<template>
  <div class="renderer">
    <div ref="main"></div>
  </div>
</template>

<script lang="ts">
import { gsap } from 'gsap';
import { mapStores } from 'pinia';
import {
  Group,
  type Camera,
  type Color,
  type Mesh,
  type MeshPhongMaterial,
  type Scene,
  type SpotLight,
  type Vector2,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { defineComponent } from 'vue';
import { GRAIN_SHADER } from '~/assets/beton/shaders/grainShader';
import { HalftonePass } from '~/assets/beton/shaders/HalftonePass';
import { configs } from '~/public/beton/configs';
import { isNullish } from '~/store/utils/isNullish';
import { useAppStore } from '~/stores/app';
import { limitNumber } from '~/utils/limitNumber';

interface NamedObjectWrapper {
  nameList: string[];
  object: Group | Mesh | null;
}

interface ObjectIdentifier {
  type: string;
  name: string[];
}

enum BuildingSections {
  basement,
  ground,
  rooms,
  roof,
}

type SideSections = Record<keyof typeof BuildingSections, string[]>;

type Side = 'front' | 'back';

const objects: Record<string, Group | null> = {};

const sides: Side[] = ['front', 'back'] as const;

function getSide(settingsSide?: number) {
  if (settingsSide === undefined || sides[settingsSide] === undefined) {
    throw new Error("Can't get side.");
  }

  return sides[settingsSide];
}

const renderedObjects = {
  front: new Group(),
  back: new Group(),
};

let scene: Scene | null = null;
let camera: Camera | null = null;

let orbitControls: OrbitControls;
let grainPass: ShaderPass;
let halftonePassDotMatrix: HalftonePass;
let halftonePassGrayscale: HalftonePass;
const objLoader = new OBJLoader();

export default defineComponent({
  data(): {
    renderer: null | WebGLRenderer;
    isDev: boolean;
    rendering: boolean;
    objectTypes: {
      front: SideSections,
      back: SideSections;
    },

    objects: {
      front: Group;
      back: Group;
    },
    highlightedObjects: unknown[];
  } {
    return {
      renderer: null,
      isDev: process.env.NODE_ENV === 'development',
      rendering: false,
      objectTypes: {
        front: {
          roof: [],
          ground: [],
          rooms: [],
          basement: [],
        },
        back: {
          roof: [],
          ground: [],
          rooms: [],
          basement: [],
        },
      },
      objects: {
        front: new this.$three.Group(),
        back: new this.$three.Group(),
      },
      highlightedObjects: [],
    };
  },
  computed: {
    ...mapStores(useAppStore),
    side(): Side {
      return this.appStore.settings?.side === 0 ? 'front' : 'back';
    },
    currentColumn(): number {
      return limitNumber(this.appStore.settings?.currentColumn ?? 0, {
        min: 0,
        max: (this.appStore.settings?.totalColumns ?? 1) - 1,
        step: 1,
        default: 0,
      });
    },
  },
  watch: {
    async 'appStore.settings.totalColumns'(): Promise<void> {
      if (!this.rendering) {
        this.rendering = true;
        await this.renderAll();
        this.highlightCurrentBuildingColumn(this.currentColumn);
        this.rendering = false;
      }
    },
    async 'appStore.settings.totalRows'(): Promise<void> {
      if (!this.rendering) {
        this.rendering = true;
        await this.renderAll();
        this.highlightCurrentBuildingColumn(this.currentColumn);
        this.rendering = false;
      }
    },
    'appStore.settings.side'(side: number): void {
      this.setSide(side);
      this.highlightCurrentBuildingColumn(this.currentColumn);
    },
    async 'appStore.settings.columnType'(columnType: number): Promise<void> {
      if (!this.rendering) {
        this.rendering = true;
        await this.rerenderColumnOnBothSides(
          columnType,
          this.appStore.settings?.elementType,
        );
        this.rendering = false;
      }
    },
    async 'appStore.settings.elementType'(elementType: number): Promise<void> {
      if (!this.appStore.settings) {
        return;
      }

      if (!this.rendering) {
        this.rendering = true;
        const similarObjectInSamePlace = renderedObjects[this.side].children.find(
          (object): boolean => {
            const sameOnOtherSide = renderedObjects[
              this.side === 'front' ? 'back' : 'front'
            ].children.find((objectOnOtherSide) =>
              objectOnOtherSide.userData.objectPosition.equals(
                object.userData.objectPosition,
              ),
            );

            if (!sameOnOtherSide) {
              throw new Error('Other side element missing.');
            }

            return (
              object.userData.objectPosition.x === this.currentColumn &&
              object.userData.buildingSection === BuildingSections[2] &&
              object.userData.dimensions.equals(sameOnOtherSide.userData.dimensions)
            );
          },
        );
        if (similarObjectInSamePlace) {
          await this.rerenderColumnOnSide(
            getSide(this.appStore.settings.side),
            this.appStore.settings.columnType ?? 0,
            elementType,
          );
        } else {
          // if different columnType is in the same position we need to make sure both sides have the same width
          await this.rerenderColumnOnBothSides(
            this.appStore.settings.columnType ?? 0,
            elementType,
          );
        }
        this.rendering = false;
      }
    },
    'appStore.settings.style'(style: number): void {
      grainPass.enabled = style !== 2;
      halftonePassDotMatrix.enabled = style === 1;
      halftonePassGrayscale.enabled = style === 2;
    },
    currentColumn(currentColumn: number): void {
      this.highlightCurrentBuildingColumn(currentColumn);
    },
    highlightedObjects(objects: Mesh[], oldObjects: Mesh[]): void {
      oldObjects.forEach((object: Mesh) => {
        this.setMaterialColor(object, 0xffffff);
      });
      objects.forEach((object: Mesh) => {
        this.setMaterialColor(object, 0xdddddd);
      });
    },
  },
  async mounted(): Promise<void> {
    if (process.client) {
      await this.initThree();
    }
  },
  methods: {
    async initThree(): Promise<void> {
      if (!this.appStore.settings) {
        return;
      }

      scene = new this.$three.Scene();
      camera = new this.$three.PerspectiveCamera(
        30,
        window.innerWidth / window.innerHeight,
        1,
        1000,
      );

      this.renderer = new this.$three.WebGLRenderer();

      if (!this.isDev) {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      }

      this.renderer.toneMapping = this.$three.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.25;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = this.$three.PCFSoftShadowMap;
      (this.$refs.main as HTMLElement)?.appendChild(this.renderer.domElement);
      this.renderer.setSize(window.innerWidth, window.innerHeight);

      this.loadFloorObject();
      this.initEnvironment();

      const target = new this.$three.WebGLRenderTarget(
        window.innerWidth,
        window.innerHeight,
        { samples: 4 },
      );

      const composer = new EffectComposer(this.renderer, target);

      if (!this.isDev) {
        composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      }

      this.initShaders(composer);

      composer.render();

      sides.forEach((side: Side): void => {
        renderedObjects[side].scale.set(0.001, 0.001, 0.001);
        scene?.attach(renderedObjects[side]);
      });

      await this.renderAll();

      const animate = (
        composer: EffectComposer,
        scene: Scene,
        camera: Camera,
      ): void => {
        if (!this.appStore.settings || !grainPass.uniforms.rand) {
          return;
        }

        composer.render();
        if (halftonePassGrayscale && halftonePassGrayscale.uniforms.random) {
          halftonePassGrayscale.uniforms.random.value = 1 - Math.random();
        }
        if (this.appStore.settings.style !== 2) {
          grainPass.uniforms.rand.value = Math.random();
        }

        requestAnimationFrame(() => animate(composer, scene, camera));
      };

      animate(composer, scene, camera);
    },
    initShaders(composer: EffectComposer): void {
      if (!scene || !camera || !this.appStore.settings) {
        return;
      }

      composer.addPass(new RenderPass(scene, camera));

      grainPass = new ShaderPass(GRAIN_SHADER);
      composer.addPass(grainPass);

      halftonePassDotMatrix = new HalftonePass(window.innerWidth, window.innerHeight, {
        shape: 1,
        radius: 4,
        scatter: 0,
        blending: 1,
        blendingMode: 0,
        greyscale: false,
      });

      halftonePassGrayscale = new HalftonePass(window.innerWidth, window.innerHeight, {
        shape: 1,
        radius: 2,
        scatter: 1,
        blending: 1,
        blendingMode: 0,
        greyscale: true,
      });

      composer.addPass(halftonePassDotMatrix);
      composer.addPass(halftonePassGrayscale);

      grainPass.enabled = this.appStore.settings.style !== 2;
      halftonePassDotMatrix.enabled = this.appStore.settings.style === 1;
      halftonePassGrayscale.enabled = this.appStore.settings.style === 2;
    },
    initEnvironment(): void {
      if (!this.renderer || !camera || !scene) {
        return;
      }

      orbitControls = new OrbitControls(camera, this.renderer.domElement);
      this.renderer.setClearColor(0x201000, 1);

      scene.fog = new this.$three.FogExp2(0x301505, 0.002);
      const light = new this.$three.AmbientLight(0x151000);
      scene.add(light);

      const spotlight0 = this.getSpotlight(new this.$three.Color(0xffcc99), 3);
      scene.add(spotlight0);
      spotlight0.position.set(50, 60, -30);

      const spotlight1 = this.getSpotlight(new this.$three.Color(0xffaa77), 1);
      scene.add(spotlight1);
      spotlight1.position.set(0, 60, 60);

      camera.position.set(60, 10, -80 * (((this.appStore.settings?.side ?? 0) - 0.5) * 2));
      const lookAtTarget = new this.$three.Vector3(10, 17, 0);
      camera.lookAt(lookAtTarget);

      orbitControls.target = lookAtTarget;
      orbitControls.update();
    },
    setSide(sideNumber: number): void {
      if (!camera) {
        return;
      }

      const position = new this.$three.Vector3(60, 10, -80 * ((sideNumber - 0.5) * 2));

      if (orbitControls) {
        const lookAtTarget = new this.$three.Vector3(10, 17, 0);
        gsap.to(camera.position, {
          ...position,
          duration: 1,
          onUpdate() {
            camera?.lookAt(lookAtTarget);
          },
        });
      }
    },
    async rerenderColumnOnBothSides(
      columnType: number | null,
      elementType: number | null = null,
    ): Promise<void> {
      for (const side of sides) {
        await this.rerenderColumnOnSide(side, columnType, elementType);
      }
      this.highlightCurrentBuildingColumn(this.currentColumn);
    },
    async rerenderColumnOnSide(
      side: Side,
      columnType: number | null,
      elementType: number | null = null,
    ): Promise<void> {
      const objectWithSamePosition = renderedObjects[side].children.find(
        (child): boolean => {
          return (
            child.userData.objectPosition.x === this.currentColumn &&
            child.userData.objectPosition.y === 0
          );
        },
      );

      if (!objectWithSamePosition) {
        throw new Error("Can't find object on other side");
      }

      await this.renderColumn(
        side,
        new this.$three.Vector3(
          objectWithSamePosition.userData.columnPosition.x,
          objectWithSamePosition.userData.columnPosition.y,
          0,
        ),
        this.currentColumn,
        columnType ?? 0,
        elementType ?? 0,
      );
    },
    highlightCurrentBuildingColumn(currentColumn: number): void {
      const selectedSide = getSide(this.appStore.settings?.side);

      if (!selectedSide) {
        return;
      }

      this.highlightedObjects = renderedObjects[selectedSide].children.filter(
        (object): boolean => {
          return object.userData.objectPosition.x === currentColumn;
        },
      );
    },
    async getObject(nameList: string[]): Promise<NamedObjectWrapper> {
      const name = nameList.toString();
      const result: NamedObjectWrapper = {
        nameList,
        object: null,
      };

      switch (nameList.length) {
        case 0: {
          const geometry = new this.$three.BoxGeometry(0, 0, 0);
          geometry.computeBoundingBox();
          const group = new this.$three.Group();
          group.add(new this.$three.Mesh(geometry));
          result.object = group.clone();

          return result;
        }
        case 1: {
          if (!(name in objects) || isNullish(objects[name])) {
            result.object = await this.loadObjectFile(name);
          } else {
            result.object = objects[name].clone();
          }

          return result;
        }
        default: {
          const tempObjects = [];

          if (name in objects && objects[name]) {
            result.object = objects[name].clone();

            return result;
          }

          for (const objectName of nameList) {
            if (!(objectName in objects) || !objects[objectName]) {
              tempObjects.push(await this.loadObjectFile(objectName));
            } else {
              tempObjects.push(objects[objectName].clone());
            }
          }

          result.object = this.mergeObjects(tempObjects, nameList);

          return result;
        }
      }
    },
    mergeObjects(objectGroups: Group[], name: string[]): Group {
      const group = new this.$three.Group();

      for (const objectGroup of objectGroups) {
        const child = objectGroup.children[0]?.clone() as Mesh;

        if (!child) {
          throw new Error("Couldn't find child.");
        }

        child.geometry.computeBoundingBox();
        group.add(child);
      }

      let offsetX = 0;
      for (const obj of group.children) {
        obj.position.x = obj.position.x + offsetX;
        offsetX = offsetX + ((obj as Mesh).geometry.boundingBox?.max.x ?? 0);
        obj.updateMatrix();
      }

      objects[String(name)] = group.clone();

      return group;
    },
    async loadObjectFile(name: string): Promise<Group> {
      const loadedObject = await objLoader.loadAsync(`/obj/objects/${name}`);

      if (loadedObject.children.length < 1) {
        throw new Error(`Missing model: ${name}`);
      }

      loadedObject.traverse((child: Mesh | any): void => {
        if (child instanceof this.$three.Mesh) {
          child.geometry.computeBoundingBox();
          // child.material = betonMaterial;
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      objects[name] = loadedObject.clone();

      return loadedObject;
    },
    async renderAll(): Promise<void> {
      if (!this.appStore.settings) {
        return;
      }

      for (const side of sides) {
        this.removeObsoleteObjects(
          side,
          new this.$three.Vector2(
            this.appStore.settings.totalColumns,
            this.appStore.settings.totalRows,
          ),
        );
        const currentDimensions = new this.$three.Vector3(0, 0, 0);
        for (
          let columnIndex = 0;
          columnIndex < (this.appStore.settings?.totalColumns ?? 0);
          columnIndex++
        ) {
          const renderedColumnDimensions = await this.renderColumn(
            side,
            currentDimensions,
            columnIndex,
          );

          if (!renderedColumnDimensions) {
            return;
          }

          currentDimensions.set(
            currentDimensions.x + renderedColumnDimensions.x,
            currentDimensions.y,
            currentDimensions.z,
          );
        }
      }
    },
    async renderColumn(
      side: Side,
      fullSize: Vector3,
      objectX: number,
      columnType: number = 0,
      elementType = 0,
    ): Promise<Vector3 | undefined> {
      const currentColumnDimensions = fullSize.clone();
      let renderedCellDimensions;

      for (let cellIndex = 0; cellIndex < (this.appStore.settings?.totalRows ?? 0); cellIndex++) {
        const position = new this.$three.Vector2(objectX, cellIndex);
        renderedCellDimensions = await this.renderCell(
          side,
          columnType,
          elementType,
          currentColumnDimensions,
          position,
        );
        currentColumnDimensions.set(
          currentColumnDimensions.x,
          currentColumnDimensions.y + renderedCellDimensions.y,
          currentColumnDimensions.z,
        );
      }

      if (!renderedCellDimensions) {
        return;
      }

      currentColumnDimensions.x = currentColumnDimensions.x + renderedCellDimensions.x;

      return renderedCellDimensions;
    },
    async renderCell(
      side: Side,
      columnType: number = 0,
      elementType: number = 0,
      columnPosition: Vector3,
      objectPosition: Vector2,
    ): Promise<Vector3> {
      const oldObject = renderedObjects[side].children.find((object) =>
        object.userData.objectPosition.equals(objectPosition),
      ) as Mesh;

      const buildingSection = this.getBuildingSectionByYCoordinate(objectPosition.y);

      if (!buildingSection) {
        throw new Error('Section not found.');
      }

      if (buildingSection === BuildingSections[3]) {
        // for roof elements, the elementType is always based on if it's the first or last column.
        elementType = 0;
        if (objectPosition.x === (this.appStore.settings?.totalColumns ?? 0) - 1) {
          elementType = 2;
        }
        if (objectPosition.x === 0) {
          elementType = 1;
        }
      }
      const nameListConfig = this.getObjectFileName(
        columnType,
        buildingSection,
        elementType,
      );

      const oldObjectDimensions = this.getDimensionsFromUserData(oldObject);
      const object = await this.replaceObjectIfNeeded(
        oldObject,
        oldObjectDimensions,
        side,
        objectPosition.clone(),
        nameListConfig.name,
        buildingSection,
        elementType,
        columnType,
        columnPosition,
        nameListConfig.type,
      );

      return object.userData.dimensions;
    },
    async replaceObjectIfNeeded(
      result: Mesh | null,
      oldObjectDimensions: Vector3 | null,
      side: Side,
      objectPosition: Vector2,
      nameList: string[],
      buildingSection: string,
      elementType: number,
      columnType: number,
      columnPosition: Vector3,
      objectType: string,
    ): Promise<Mesh> {
      if (result) {
        if (
          result.userData.name === nameList?.toString() &&
          result.userData.columnPosition.equals(columnPosition) &&
          objectType === buildingSection
        ) {
          return result;
        }
        result.removeFromParent();
      }

      const generatedObject = await this.generateObject(
        side,
        nameList,
        objectPosition,
        elementType,
        columnType,
        columnPosition,
        buildingSection,
        objectType,
      );
      if (oldObjectDimensions) {
        this.moveNeighbors(oldObjectDimensions, generatedObject, side);
      }

      return generatedObject;
    },
    async generateObject(
      side: Side,
      nameList: string[],
      objectPosition: Vector2,
      elementType: number,
      columnType: number,
      columnPosition: Vector3,
      buildingSection: string,
      objectType: string,
    ): Promise<Mesh> {
      const object = await this.getObject(nameList);
      const objectModel = object.object as Mesh | undefined;

      if (!objectModel) {
        throw new Error('Object model not found.');
      }

      const dimensions = this.getObjectDimensions(objectModel);
      this.setBetonMaterial(objectModel);
      renderedObjects[side].add(objectModel);
      objectModel.userData = {
        name: object.nameList.toString(),
        objectType,
        elementType,
        columnType,
        buildingSection,
        dimensions,
        objectPosition: objectPosition.clone(),
        columnPosition: columnPosition.clone(),
      };
      if (side === 'back') {
        objectModel.scale.z = -1;
      }
      const position = columnPosition.clone();
      objectModel.position.set(position.x, position.y, 0);

      return objectModel;
    },
    removeObsoleteObjects(side: Side, objectPosition: Vector2): void {
      const results = renderedObjects[side].children.filter((object) => {
        return (
          object.userData.objectPosition.x >= objectPosition.x ||
          object.userData.objectPosition.y >= objectPosition.y
        );
      });
      results.forEach((result): void => {
        result.removeFromParent();
      });
    },
    getDimensionsFromUserData(object: Mesh | null): Vector3 | null {
      return object?.userData.dimensions.clone() ?? null;
    },
    moveNeighbors(oldObjectDimensions: Vector3, newObject: Mesh, side: Side): void {
      const oldX = oldObjectDimensions?.x ?? 0;
      const objectsToMove = renderedObjects[side].children.filter((object) => {
        return (
          object.userData.objectPosition.x > newObject.userData.objectPosition.x &&
          object.userData.objectPosition.y === newObject.userData.objectPosition.y
        );
      });
      const ObjectsForDistance = renderedObjects[side].children.filter((object) => {
        return (
          object.userData.objectPosition.x < newObject.userData.objectPosition.x &&
          object.userData.objectPosition.y === newObject.userData.objectPosition.y
        );
      });
      let oldDistX = 0;
      let newDistX = 0;
      ObjectsForDistance.forEach(
        (element) => (oldDistX = oldDistX + element.userData.dimensions.x),
      );
      ObjectsForDistance.forEach(
        (element) => (newDistX = newDistX + element.userData.dimensions.x),
      );
      oldDistX += oldX;
      newDistX += newObject.userData.dimensions.x;
      objectsToMove.forEach((object): void => {
        object.position.x = object.position.x + (newDistX - oldDistX);
        object.userData.columnPosition.x = object.position.x;
      });
    },
    getObjectFileName(
      columnType: number,
      buildingSection: keyof typeof BuildingSections,
      elementType: number,
    ): ObjectIdentifier {
      if (!configs?.[columnType]) {
        throw new Error('No configs found.');
      }

      const elements = configs[columnType].elements;

      const groundLength = elements.ground.length;
      // If there is no model for the ground element, use the rooms element.
      if (buildingSection === BuildingSections[1] && groundLength === 0) {
        buildingSection = BuildingSections[2] as keyof typeof BuildingSections;
      }

      const section = elements[buildingSection];

      const objectLength = section.length ?? 0;

      return {
        type: buildingSection,
        name: section[elementType % objectLength] ?? [],
      };
    },
    getBuildingSectionByYCoordinate(y: number): keyof typeof BuildingSections {
      let section: string | undefined;

      switch (y) {
        case 0:
          section = BuildingSections[0];
          break;
        case 1:
          section = BuildingSections[1];
          break;
        default:
          section = y + 1 === this.appStore.settings?.totalRows
            ? BuildingSections[3]
            : BuildingSections[2];
      }

      if (!section) {
        throw new Error('Building section not found.');
      }

      return section as keyof typeof BuildingSections;
    },
    getPreviousElement(side: Side, objectPosition: Vector2): Mesh {
      const mesh = renderedObjects[side].children.find(
        (object) =>
          object.userData.objectPosition.x === objectPosition.x &&
          object.userData.objectPosition.y === 1,
      ) as Mesh;

      if (!mesh) {
        throw new Error('Mesh not found.');
      }

      return mesh;
    },
    getPreviousElementType(side: Side, objectPosition: Vector2): number {
      const object = this.getPreviousElement(side, objectPosition);

      return object?.userData.elementType ?? 0;
    },
    getObjectDimensions(objectModel: Mesh): Vector3 {
      const child = objectModel.children[0] as Mesh | undefined;

      if (!child) {
        throw new Error('Children not found.');
      }

      const x = objectModel.children
        .map((child) => (child as Mesh)?.geometry.boundingBox?.max.x ?? 0)
        .reduce((accumulator: number, value: number): number => accumulator + value);

      const y =
        (child.geometry.boundingBox?.max.y ?? 0) -
        (child.geometry.boundingBox?.min.y ?? 0);
      const z =
        (child.geometry.boundingBox?.max.z ?? 0) -
        (child.geometry.boundingBox?.min.z ?? 0);

      return new this.$three.Vector3(x, y, z);
    },
    setBetonMaterial(targetObject: Mesh): void {
      const betonMaterial = new this.$three.MeshPhongMaterial({
        color: 0xffffff,
      });

      for (const child of targetObject.children) {
        (child as Mesh).material = betonMaterial.clone();
      }
    },
    setMaterialColor(targetObject: Mesh, color: number): void {
      for (const child of targetObject.children) {
        ((child as Mesh).material as MeshPhongMaterial).color.setHex(Number(color));
      }
    },
    getSpotlight(color: Color, intensity: number): SpotLight {
      const light = new this.$three.SpotLight(color, intensity);
      light.angle = Math.PI / 3;
      light.penumbra = 1.13;
      light.castShadow = true;
      light.shadow.mapSize.x = 2 * 4096;
      light.shadow.mapSize.y = 2 * 4096;
      light.shadow.radius = 20;

      return light;
    },
    async loadFloorObject(): Promise<void> {
      if (!scene) {
        throw new Error('No scene found.');
      }

      const mtlLoader = new MTLLoader();

      const materials = await mtlLoader.loadAsync('/obj/material.lib');
      objLoader.setMaterials(materials);

      const loadedObject = await objLoader.loadAsync('/obj/mars.obj');
      loadedObject.scale.set(0.007, 0.007, 0.007);
      loadedObject.rotation.y = Math.PI / 2;
      loadedObject.position.set(-110, -6.45, 22);

      const textureLoader = new TGALoader();
      const loadedNormalsTexture = await textureLoader.load('/obj/MarsEnv_nrm.tga');
      const loadedSpecTexture = await textureLoader.load('/obj/MarsEnv_spc.tga');
      const loadedMapTexture = await textureLoader.load('/obj/MarsEnv_diff.tga');

      const child = loadedObject.children[0] as Mesh | undefined;

      if (!child) {
        console.error('Object could not be loaded.');

        return;
      }

      (child.material as MeshPhongMaterial).normalMap = loadedNormalsTexture;
      (child.material as MeshPhongMaterial).specularMap = loadedSpecTexture;
      (child.material as MeshPhongMaterial).map = loadedMapTexture;
      child.receiveShadow = true;

      scene.add(loadedObject);
    },
  },
});
</script>
