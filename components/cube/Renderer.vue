<template>
  <div class="renderer">
    <div ref="main"></div>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import {
  BoxGeometry,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PointLight,
  SphereGeometry,
  Vector3,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { defineComponent } from 'vue';
import { HalftonePass } from '~/assets/cube/shaders/HalftonePass.js';
import { useAppStore } from '~/stores/app';

interface LightConfig {
  position: Vector3;
  intensity: number;
  distance: number;
}

interface CubeConfig {
  position: Vector3;
  rotation: Vector3;
}

const SIZE = 1; // dynamic scene size for edge debugging
const OBJECTS: {
  lights: LightConfig[];
  cubes: CubeConfig[];
} = {
  lights: [
    {
      position: new Vector3(50 * SIZE, 30 * SIZE, -15 * SIZE),
      intensity: 40,
      distance: 100 * SIZE,
    },
    {
      position: new Vector3(-32 * SIZE, 7 * SIZE, -8 * SIZE),
      intensity: 7,
      distance: 1000 * SIZE,
    },
  ],
  cubes: [
    {
      position: new Vector3(-0.7, 0, -0.75),
      rotation: new Vector3(0, 0.17, 0),
    },
    {
      position: new Vector3(1, 0, -5.5),
      rotation: new Vector3(0, -0.28, 0),
    },
    {
      position: new Vector3(3.4, 0, -11),
      rotation: new Vector3(0, 0.36, 0),
    },
    {
      position: new Vector3(-4.5, 0, -14),
      rotation: new Vector3(0, 0.1, 0),
    },
  ],
};

const HALFTONE_PARAMS = {
  shape: 1,
  radius: 12,
  scatter: 0,
  blending: 1,
  blendingMode: 0,
  greyscale: false,
  hideR: false,
  hideG: true,
  hideB: true,
  disable: false,
};

export default defineComponent({
  data(): {
    window: Window;
    cubes: Mesh<BufferGeometry>[];
  } {
    return {
      window,
      cubes: [],
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  mounted() {
    if (process.client) {
      this.initThree();

      document.addEventListener('keyup', (event) => {
        if (event.keyCode === 32 && this.appStore.stopMultiplicator !== 0) {
          this.appStore.SET_STOP_MULTIPLICATOR(0);
        } else {
          this.appStore.SET_STOP_MULTIPLICATOR(1);
        }
      });
    }
  },
  methods: {
    initThree(): void {
      if (!this.appStore.settings || !this.$three) {
        return;
      }

      const cameraDistance = 42 * SIZE;
      const scene = new this.$three.Scene();
      const camera = new this.$three.PerspectiveCamera(
        12,
        window.innerWidth / window.innerHeight,
        0.1,
        2000 * SIZE,
      );

      scene.background = new this.$three.Color(0x000000);
      const renderer = new this.$three.WebGLRenderer({
        antialias: true,
        logarithmicDepthBuffer: true,
      });
      renderer.debug.checkShaderErrors = true;
      renderer.autoClear = true;
      renderer.autoClearDepth = true;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = this.$three.PCFSoftShadowMap;
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      (this.$refs.main as HTMLElement)?.appendChild(renderer.domElement);

      scene.background = new this.$three.Color(0x000000);

      const bulbGeometry = new this.$three.SphereGeometry(0.02 * SIZE, 16, 8);
      const bulbMaterial = new this.$three.MeshBasicMaterial({
        // emissive: 0xffffee,
        // emissiveIntensity: 1,
        color: 0x000000,
      });
      OBJECTS.lights.forEach((light: LightConfig): void => {
        scene.add(
          this.getLight(
            bulbGeometry,
            bulbMaterial,
            light.position,
            light.intensity,
            light.distance,
          ),
        );
      });

      const cubeGeometry = new this.$three.BoxGeometry(4 * SIZE, 4 * SIZE, 4 * SIZE);
      const cubeMaterial = new this.$three.MeshPhongMaterial({
        transparent: true,
        color: 0x222222,
      });
      OBJECTS.cubes.forEach((cubeSettings, i) => {
        const cube = this.getCube(
          cubeGeometry,
          cubeMaterial,
          cubeSettings.position,
          cubeSettings.rotation,
        );
        this.cubes[i] = cube;
        scene.add(cube);
      });

      scene.add(this.getPlane());

      const halftonePass = new HalftonePass(
        window.innerWidth,
        window.innerHeight,
        HALFTONE_PARAMS,
      );

      const renderPass = new RenderPass(scene, camera);
      const composer = new EffectComposer(renderer);

      const bokehPass = new BokehPass(scene, camera, {
        focus: cameraDistance,
        aperture: 0.0005,
        maxblur: 1,
        // width: window.innerWidth,
        // height: window.innerHeight,
      });
      bokehPass.needsSwap = true; // important to enable combination with other passes

      composer.addPass(renderPass);
      // composer.addPass(bokehPass);
      composer.addPass(halftonePass);

      camera.position.set(0.1 * SIZE, 7.8 * SIZE, cameraDistance); // lift camera...
      camera.rotation.set(-0.16, 0, 0); // ...and look down

      let keyframe = 0;
      const animate = () => {
        keyframe++;
        requestAnimationFrame(animate);
        this.switchCubeOpacity(keyframe);
        // this.switchCubes(keyframe);
        // this.switchChannels(keyframe, halftonePass);
        composer.render();
      };

      new OrbitControls(camera, renderer.domElement);
      animate();
    },
    getLight(
      geometry: SphereGeometry,
      material: MeshBasicMaterial,
      position: Vector3,
      intensity: number,
      distance: number,
    ): PointLight {
      const bulbLight = new this.$three.PointLight(0xffffff, intensity, distance, 2);
      bulbLight.add(new this.$three.Mesh(geometry, material));
      bulbLight.position.set(position.x, position.y, position.z);
      bulbLight.castShadow = true;
      bulbLight.shadow.radius = 4;
      bulbLight.shadow.mapSize.width = 2048 * 2;
      bulbLight.shadow.mapSize.height = 2048 * 2;
      bulbLight.shadow.blurSamples = 8;

      return bulbLight;
    },
    getCube(
      geometry: BoxGeometry,
      material: MeshPhongMaterial,
      position: Vector3,
      rotation: Vector3,
    ): Mesh {
      const cube = new this.$three.Mesh(geometry, material);
      cube.position.set(position.x * SIZE, position.y * SIZE, position.z * SIZE);
      if (rotation) {
        cube.rotation.set(rotation.x, rotation.y, rotation.z);
      }
      cube.castShadow = true;
      cube.receiveShadow = true;

      return cube;
    },
    getPlane(): Mesh {
      const planeGeometry = new this.$three.PlaneGeometry(2000 * SIZE, 2000 * SIZE, 8, 8);
      const planeMaterial = new this.$three.MeshPhongMaterial({
        color: 0x333333,
      });
      const plane = new this.$three.Mesh(planeGeometry, planeMaterial);
      plane.receiveShadow = true;
      plane.position.set(0, -2.001 * SIZE, 0);
      plane.rotation.x = -(Math.PI / 2);
      plane.rotation.z = -(Math.PI / 2);

      return plane;
    },
    switchChannels(keyframe: number, halftonePass: HalftonePass): void {
      if (keyframe % 90 === 0) {
        halftonePass.uniforms.hideR.value = false;
        halftonePass.uniforms.hideG.value = true;
        halftonePass.uniforms.hideB.value = true;
      }
      if (keyframe % 90 === 30) {
        halftonePass.uniforms.hideR.value = true;
        halftonePass.uniforms.hideG.value = false;
        halftonePass.uniforms.hideB.value = true;
      }
      if (keyframe % 90 === 60) {
        halftonePass.uniforms.hideR.value = true;
        halftonePass.uniforms.hideG.value = true;
        halftonePass.uniforms.hideB.value = false;
      }
    },
    switchCubeOpacity(keyframe: number): void {
      if (this.cubes[0] && 'opacity' in this.cubes[0].material) {
        this.cubes[0].material.opacity = (keyframe % 100) / 100;
      }
    },
    switchCubes(keyframe: number): void {
      if (!this.cubes?.[1] || !this.cubes[2] || !this.cubes[3]) {
        return;
      }
      if (keyframe % 90 === 0) {
        this.cubes[1].visible = true;
        this.cubes[2].visible = false;
        this.cubes[3].visible = false;
      }
      if (keyframe % 90 === 30) {
        this.cubes[1].visible = false;
        this.cubes[2].visible = true;
        this.cubes[3].visible = false;
      }
      if (keyframe % 90 === 60) {
        this.cubes[1].visible = false;
        this.cubes[2].visible = false;
        this.cubes[3].visible = true;
      }
    },
  },
});
</script>

<style scoped>
.renderer {
  filter: brightness(1000%) grayscale(100%) contrast(5000%);
}
</style>
