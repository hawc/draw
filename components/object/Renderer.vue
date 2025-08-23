<template>
  <div class="renderer">
    <div ref="main"></div>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { Wireframe } from 'three/examples/jsm/lines/Wireframe.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RGBShiftShader } from 'three/examples/jsm/shaders/RGBShiftShader.js';
import { defineComponent } from 'vue';
import { GRAIN_SHADER } from '~/assets/beton/shaders/grainShader';
import { useAppStore } from '~/stores/app';

interface BloomParameters {
  exposure: number;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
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
    initThree(): void {
      if (!this.appStore.settings || !this.$three) {
        return;
      }

      let params: BloomParameters = {
        exposure: Number(this.appStore.settings.exposure),
        bloomThreshold: 0,
        bloomStrength: Number(this.appStore.settings.bloomStrength),
        bloomRadius: Number(this.appStore.settings.bloomRadius),
      };

      const CAMERA_DISTANCE = 8;
      const scene = new this.$three.Scene();
      const camera = new this.$three.PerspectiveCamera(
        55,
        window.innerWidth / window.innerHeight,
        0.1,
        2000,
      );

      scene.background = new this.$three.Color(0x000000);
      const renderer = new this.$three.WebGLRenderer({ antialias: false });
      // pixelation is fine for crt display
      // renderer.setPixelRatio(window.devicePixelRatio);
      // renderer.toneMapping = THREE.ReinhardToneMapping;
      renderer.setSize(window.innerWidth, window.innerHeight);
      (this.$refs.main as HTMLElement)?.appendChild(renderer.domElement);

      const bloomPass = new UnrealBloomPass(
        new this.$three.Vector2(window.innerWidth, window.innerHeight),
        1.5,
        0.4,
        0.85,
      );

      // bloomPass.exposure = params.exposure;
      bloomPass.threshold = params.bloomThreshold;
      bloomPass.strength = params.bloomStrength;
      bloomPass.radius = params.bloomRadius;
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(bloomPass);

      const grainPass = new ShaderPass(GRAIN_SHADER);
      composer.addPass(grainPass);

      const RGBShift = new ShaderPass(RGBShiftShader);
      if (RGBShift.uniforms.amount) {
        RGBShift.uniforms.amount.value = 0;
      }
      composer.addPass(RGBShift);

      composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      const geometry = new this.$three.ConeGeometry(6, 9, 4, 1, true);
      // geometry.parameters.openEnded = true;
      const edges = new this.$three.EdgesGeometry(geometry);
      const geo = new LineSegmentsGeometry().fromEdgesGeometry(edges);
      const matLine = new LineMaterial({
        color: 0xff2222,
        linewidth: this.appStore.settings.lineWidth,
        dashed: false,
      });
      matLine.resolution.set(window.innerWidth, window.innerHeight);
      const line = new Wireframe(geo, matLine);
      line.computeLineDistances();
      line.scale.set(1, 1, 1);
      scene.add(line);
      line.position.set(0, 0, -10);
      line.scale.set(
        this.appStore.settings.size ?? 1,
        this.appStore.settings.size ?? 1,
        this.appStore.settings.size ?? 1,
      );

      const line2 = line.clone();
      line2.scale.set(0.3, 0.3, 0.3);
      line2.position.set(0, 6, -10);
      line2.visible = false;
      scene.add(line2);

      const line3 = line.clone();
      line3.scale.set(0.3, 0.3, 0.3);
      line3.position.set(0, -6, -10);
      line2.visible = false;
      scene.add(line3);

      camera.position.set(0, 0, CAMERA_DISTANCE);

      // Too many filters - not enough performance :(

      // let counter = 1.0;
      // const grainPass = new ShaderPass(GRAIN_SHADER);
      // grainPass.renderToScreen = true;
      // composer.addPass(grainPass);

      const animate = () => {
        // counter += 0.01;
        // grainPass.uniforms["amount"].value = counter;
        requestAnimationFrame(animate);
        if (this.appStore.stopMultiplicator !== 0) {
          updateContent();
          if (grainPass.uniforms.rand) {
            grainPass.uniforms.rand.value = Math.random();
          }
        }
        composer.render();
      };

      let rotation = 0;

      const updateContent = () => {
        if (!this.appStore.settings) {
          return;
        }

        matLine.linewidth = this.appStore.settings.lineWidth ?? 0;
        params = {
          exposure: Number(this.appStore.settings.exposure),
          bloomThreshold: 0,
          bloomStrength: Number(this.appStore.settings.bloomStrength),
          bloomRadius: Number(this.appStore.settings.bloomRadius),
        };
        bloomPass.strength = params.bloomStrength;
        bloomPass.radius = params.bloomRadius;
        rotation = rotation + (6 * (this.appStore.settings.speed ?? 1)) / 180;
        line.rotation.set(0, rotation, 0);
        line2.rotation.set(0, rotation, 0);
        line3.rotation.set(0, rotation, 0);
        // line.scale.y = this.appStore.settings.lineHeight;
        line.scale.set(
          this.appStore.settings.size ?? 1,
          this.appStore.settings.size ?? 1,
          this.appStore.settings.size ?? 1,
        );
        // line2.scale.set(0.5 * this.appStore.settings.size, 0.5 * this.appStore.settings.size, 0.5 * this.appStore.settings.size);
        // camera.position.set(0, 0, CAMERA_DISTANCE - this.appStore.settings.size);
        camera.position.set(0, 0, CAMERA_DISTANCE);
        const showSecondary = this.appStore.settings.showSecondary ?? 0;
        line2.visible = showSecondary > 0.25;
        line3.visible = showSecondary > 0.25;
        if (RGBShift.uniforms.amount) {
          if (showSecondary > 0.5) {
            RGBShift.uniforms.amount.value = Math.random() / 50;
          } else {
            RGBShift.uniforms.amount.value = 0;
          }
        }
      };
      animate();
    },
  },
});
</script>
