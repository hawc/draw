<template>
  <div class="renderer">
    <div
      ref="main"
      class="main"
    ></div>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import type { Camera, Color, PointLight, Scene, WebGLRenderer } from 'three';
import WebGL from 'three/examples/jsm/capabilities/WebGL.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

if (WebGL.isWebGL2Available() === false) {
  console.error('No WebGL2 support');
}

let scene: Scene;
let camera: Camera;
let renderer: WebGLRenderer;
let composer: EffectComposer;
let outlinePass: OutlinePass;
let outlinePass2: OutlinePass;

export default defineComponent({
  data() {
    return {
      isDev: process.env.NODE_ENV === 'development',
      rotation: new this.$three.Vector3(0, 0, 0),
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  mounted(): void {
    if (process.client) {
      this.initThree();
    }
  },
  methods: {
    initThree(): void {
      if (!this.appStore.settings || !this.$three) {
        return;
      }

      scene = new this.$three.Scene();
      camera = new this.$three.PerspectiveCamera(
        30,
        window.innerWidth / window.innerHeight,
        1,
        1000,
      );
      camera.position.z = 100;

      renderer = new this.$three.WebGLRenderer({ antialias: true });
      renderer.toneMapping = this.$three.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.shadowMap.enabled = true;
      if (!this.isDev) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      }

      (this.$refs.main as HTMLElement)?.appendChild(renderer.domElement);
      renderer.setSize(window.innerWidth, window.innerHeight);

      composer = new EffectComposer(renderer);

      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      outlinePass = new OutlinePass(
        new this.$three.Vector2(window.innerWidth, window.innerHeight),
        scene,
        camera,
      );
      outlinePass2 = new OutlinePass(
        new this.$three.Vector2(window.innerWidth, window.innerHeight),
        scene,
        camera,
      );

      composer.addPass(outlinePass);
      outlinePass.visibleEdgeColor.set(0xff00000);
      outlinePass2.visibleEdgeColor.set(0xff00000);
      outlinePass.hiddenEdgeColor.set(0xff00000);
      outlinePass2.hiddenEdgeColor.set(0xff00000);

      this.initEnvironment();
      this.initContent();

      this.animate();
    },
    animate() {
      composer.render();
      scene.children.forEach((child) => {
        child.rotation.y += 0.01;
        // child.rotation.set(...this.rotation);
      });
      requestAnimationFrame(() => this.animate());
    },
    initContent() {
      const planet = new this.$three.Group();
      const planetColor = 0xffffff;
      const sphereGeometry = new this.$three.SphereGeometry(10, 32, 64);
      const sphereMaterial = new this.$three.MeshBasicMaterial({
        color: planetColor,
      });
      const sphereMesh = new this.$three.Mesh(sphereGeometry, sphereMaterial);
      planet.add(sphereMesh);

      const torusGeometry = new this.$three.TorusGeometry(15, 3, 12, 120);
      const torusMaterial = new this.$three.MeshBasicMaterial({
        color: planetColor,
      });
      const torus = new this.$three.Mesh(torusGeometry, torusMaterial);
      torus.rotation.x = 1.2;
      torus.scale.z = 0.1;
      planet.add(torus);

      if (planet.children[0]) {
        outlinePass.selectedObjects = [planet.children[0]];
      }

      if (planet.children[1]) {
        outlinePass2.selectedObjects = [planet.children[1]];
      }

      scene.add(planet);
    },
    initEnvironment(): void {
      const orbitControls = new OrbitControls(camera, renderer.domElement);
      renderer.setClearColor(0x000000, 1);
      // const light = new this.$three.AmbientLight(0x000000);
      // scene.add(light);
      orbitControls.update();
    },
    getSpotlight(color: Color, intensity: number): PointLight {
      const light = new this.$three.PointLight(color, intensity);
      light.castShadow = true;
      light.shadow.mapSize.x = 4096;
      light.shadow.mapSize.y = 4096;

      return light;
    },
  },
});
</script>

<style scoped>
.renderer {
  width: 100vw;
  height: 100dvh;
}

.main {
  display: flex;
  flex-direction: column;
}

.row {
  display: flex;
  height: 100%;
  width: 100%;
}

.box {
  display: flex;
  background-color: black;
}

canvas {
  position: relative !important;
  width: 100% !important;
  height: 100% !important;
}
</style>
