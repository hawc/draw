<template>
  <div class="renderer">
    <div ref="main"></div>
    <div class="overlay overlay--grain"></div>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import type { PerspectiveCamera } from 'three';
import { defineComponent } from 'vue';
import { useAppStore } from '~/stores/app';

interface ScreenSize {
  x: number;
  y: number;
}

export default defineComponent({
  computed: {
    ...mapStores(useAppStore),
  },
  mounted() {
    this.initThree();

    document.addEventListener('keyup', (event: KeyboardEvent) => {
      if (event.keyCode === 32 && this.appStore.stopMultiplicator !== 0) {
        this.appStore.SET_STOP_MULTIPLICATOR(0);
      } else {
        this.appStore.SET_STOP_MULTIPLICATOR(1);
      }
    });
  },
  methods: {
    getVisibleScreenSize(
      camera: PerspectiveCamera,
      cameraDistance: number,
    ): ScreenSize {
      const vFOV = this.$three.MathUtils.degToRad(camera.fov);
      const height = 2 * Math.tan(vFOV / 2) * cameraDistance;
      const width = height * camera.aspect;

      return {
        x: width,
        y: height,
      };
    },
    initThree(): void {
      if (!this.appStore.settings || !this.$three) {
        return;
      }

      const CAMERA_DISTANCE = 8;
      const scene = new this.$three.Scene();
      const camera = new this.$three.PerspectiveCamera(
        55,
        window.innerWidth / window.innerHeight,
        0.1,
        2000,
      );

      scene.background = new this.$three.Color(0x00000);
      const renderer = new this.$three.WebGLRenderer();
      renderer.setSize(window.innerWidth, window.innerHeight);
      (this.$refs.main as HTMLElement)?.appendChild(renderer.domElement);

      const geometry = new this.$three.PlaneGeometry(1, 1);
      const material = new this.$three.MeshBasicMaterial({ color: 0xffffff });
      const cube = new this.$three.Mesh(geometry, material);

      camera.position.z = CAMERA_DISTANCE;
      camera.position.x = -(
        this.getVisibleScreenSize(camera, CAMERA_DISTANCE).x / 2
      );

      const animate = () => {
        requestAnimationFrame(animate);
        if (this.appStore.stopMultiplicator !== 0) {
          updateContent();
        }
        renderer.render(scene, camera);
      };

      let lastCube = cube.clone();

      const updateContent = () => {
        if (!this.appStore.settings) {
          return;
        }

        const newCube = cube.clone();
        newCube.scale.x = this.appStore.settings.lineWidth ?? 0;
        newCube.scale.y = this.appStore.settings.lineHeight ?? 0;
        newCube.position.set(
          lastCube.position.x +
          ((this.appStore.settings.lineWidth ?? 0) + (this.appStore.settings.lineDistance ?? 0)),
          0,
          0,
        );
        scene.add(newCube);
        camera.position.x =
          camera.position.x +
          ((this.appStore.settings.lineWidth ?? 0) + (this.appStore.settings.lineDistance ?? 0));
        lastCube = newCube;
      };
      animate();
    },
  },
});
</script>
