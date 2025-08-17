<template>
  <div class="renderer">
    <canvas
      id="canvasDump"
      ref="canvasDump"
      class="skyCanvas"
    ></canvas>
  </div>
</template>

<script lang="ts">
import colormap from 'colormap';
import colorscale from 'colormap/colorScale';
import p5 from 'p5';
import { mapStores } from 'pinia';
import { defineComponent } from 'vue';
import vert from '@/assets/remote-sky/threshold.vert?raw';
import frag from '@/assets/remote-sky/threshold.frag?raw';
import { textures } from '~/assets/remote-sky/defaults';
import { useAppStore } from '~/stores/app';
import { shadeHexColor } from '~/utils/shadeHexColor';

const textureModules = import.meta.glob('~/assets/textures/*', { eager: true });

let back: p5 | null = null;
let front: p5 | null = null;

const modelTypes = ['box', 'sphere', 'torus'] as const;

export default defineComponent({
  data() {
    return {
      backLayer: (_p5: p5) => { },
      frontLayer: (_p5: p5) => { },
      skyColors: ['#00000f', '#8a6da2', '#f8eeff'],
      colors: Object.keys(colorscale),
      shades: 40,
      color1: '#000000',
      color2: '#000000',
      color3: '#000000',
    };
  },
  computed: {
    ...mapStores(useAppStore),
    sizeRatio() {
      return (document.querySelector('main canvas') as HTMLElement)?.offsetWidth / 800;
    },
    pixelDensity() {
      if (!this.appStore.settings) {
        return 0;
      }

      return (
        (1.7 - (this.appStore.settings.pixelation ?? 0)) *
        ((0.5 / window.devicePixelRatio) * this.sizeRatio)
      );
    },
    maxDimension() {
      return Math.max(window.innerWidth, window.innerHeight);
    },
  },
  watch: {
    'appStore.settings.colorName'(value: string) {
      // This is not the name of the color, but the index inside colorScale
      if (value !== null) {
        this.getColorMap(Number(value));
      }
    },
    'appStore.settings.colorPadding'(value: string) {
      if (value !== null) {
        this.getColorMap(Number(this.appStore.settings?.colorName));
      }
    },
  },
  mounted() {
    this.getColorMap(Number(this.appStore.settings?.colorName));
    this.initP5();

    document.addEventListener('keyup', (event: KeyboardEvent) => {
      if (event.key !== 'Enter') {
        return;
      }

      if (this.appStore.stopMultiplicator !== 0) {
        this.appStore.SET_STOP_MULTIPLICATOR(0);
      } else {
        this.appStore.SET_STOP_MULTIPLICATOR(1);
      }
    });
  },
  methods: {
    getColorMap(colorMapIndex: number) {
      if (!this.appStore.settings) {
        return;
      }

      const colors = colormap({
        colormap: this.colors[colorMapIndex],
        nshades: this.shades,
        format: 'hex',
        alpha: 1,
      });
      const color1 = colors[this.appStore.settings.colorPadding ?? 0];
      const color2 = colors[(colors.length - (colors.length % 2)) / 2];
      const color3 =
        colors[colors.length - 1 - (this.appStore.settings.colorPadding ?? 0)];

      if (!color1 || !color2 || !color3) {
        console.error('Color not defined.');

        return;
      }

      this.color1 = color1;
      this.color2 = color2;
      this.color3 = color3;
    },
    hexToRgb(hex: string) {
      const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
      hex = hex.replace(shorthandRegex, (_m, r, g, b) => {
        return r + r + g + g + b + b;
      });

      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);

      if (!result) {
        throw new Error(`Couldn't parse color ${hex}.`);
      }

      return Array.from(
        new Float32Array([
          parseInt(result[1] ?? '', 16) / 255,
          parseInt(result[2] ?? '', 16) / 255,
          parseInt(result[3] ?? '', 16) / 255,
        ]),
      );
    },
    initP5() {
      let loadedRingsTexture: p5.Image;
      let loadedRingsTexture2: p5.Image;

      const loadedTextures: p5.Image[] = [];

      this.backLayer = (p: p5) => {
        let bgShader: p5.Shader;
        let loadedBgTexture: p5.Image;
        let backgroundGraphic: p5.Graphics;

        p.setup = () => {
          const bgTexture = (textureModules['/assets/textures/bg.jpg'] as any).default;
          loadedBgTexture = p.loadImage(bgTexture, (img) => {
            p.image(img, -400, -400, 800, 800);
          });
          p.frameRate(30);
          const backCanvas = p.createCanvas(800, 800, p.WEBGL);
          backCanvas.class('skyCanvas');
          backgroundGraphic = p.createGraphics(800, 800, p.WEBGL);

          bgShader = p.createShader(vert, frag);
          p.shader(bgShader);
          bgShader.setUniform('thresholdValue', 0.4);
          p.setAttributes('preserveDrawingBuffer', true);
        };

        p.draw = () => {
          backgroundGraphic.clear();
          p.pixelDensity(this.pixelDensity);
          const diameter =
            2 + 1.6 * ((this.appStore.settings?.globeDiameter ?? 0) / 170 - 0.5);
          backgroundGraphic.image(
            loadedBgTexture,
            -400 * diameter,
            -400 * diameter,
            800 * diameter,
            800 * diameter,
          );
          bgShader.setUniform('color1', this.hexToRgb(shadeHexColor(this.color1, 0.7)));
          bgShader.setUniform('color2', this.hexToRgb('#00000f'));
          bgShader.setUniform('color3', this.hexToRgb(shadeHexColor(this.color2, 0.7)));
          bgShader.setUniform('tex0', backgroundGraphic);
          p.rect(0, 0, p.width, p.height);
        };
      };

      this.frontLayer = (p: p5) => {
        let frontShader: p5.Shader;
        let planetGraphic: p5.Graphics;

        p.setup = () => {
          textures.forEach((texture) => {
            const url = (textureModules[`/assets/textures/${texture}.jpg`] as any).default;
            loadedTextures.push(
              p.loadImage(url),
            );
          });

          const ringsUrl = (textureModules['/assets/textures/2d2.png'] as any).default;
          loadedRingsTexture = p.loadImage(ringsUrl);

          const ringsUrl2 = (textureModules['/assets/textures/2d-donut.png'] as any).default;
          loadedRingsTexture2 = p.loadImage(ringsUrl2);

          p.frameRate(30);
          const frontCanvas = p.createCanvas(800, 800, p.WEBGL);
          frontCanvas.class('skyCanvas');
          p.setAttributes('preserveDrawingBuffer', false);
          p.setAttributes('alpha', true);
          if (!planetGraphic) {
            planetGraphic = p.createGraphics(800, 800, p.WEBGL);
          }
          if (!frontShader) {
            frontShader = p.createShader(vert, frag);
          }
        };

        let frame = 1;

        p.draw = () => {
          if (!this.appStore.settings) {
            return;
          }

          const texture = loadedTextures[this.appStore.settings.globeTexture ?? 0];

          if (!texture) {
            return;
          }

          frame =
            frame +
            0.0075 *
            (this.appStore.settings.rotationSpeed ?? 0) *
            this.appStore.stopMultiplicator;

          const modelTypeName =
            modelTypes[this.appStore.settings.modelType ?? 0] ?? 'sphere';

          planetGraphic.clear();

          p.pixelDensity(this.pixelDensity);

          planetGraphic.background(p.color(255, 0, 0));
          planetGraphic.noStroke();
          planetGraphic.fill(p.color(176, 176, 176));
          planetGraphic.texture(
            modelTypeName !== 'sphere' ? loadedRingsTexture2 : loadedRingsTexture,
          );

          planetGraphic.push();
          planetGraphic.rotateY(frame);
          planetGraphic.rotateZ(0.25);
          planetGraphic.rotateX(-0.25);
          planetGraphic.rotateY(frame * 2);

          planetGraphic.push();
          const globeDiameter = this.appStore.settings.globeDiameter ?? 0;

          planetGraphic.texture(texture);

          if (modelTypeName === 'box') {
            planetGraphic[modelTypeName](globeDiameter + 20);
          } else {
            planetGraphic[modelTypeName]?.(globeDiameter, 24, 24);
          }

          planetGraphic.pop();

          planetGraphic.push();
          planetGraphic.rotateX(0);
          planetGraphic.rotateY(0);
          planetGraphic.rotateZ(0);
          planetGraphic.rotateX(Math.PI / 2);
          let torusDetailY = 2;

          switch (modelTypeName) {
            case 'torus':
              torusDetailY = 24;
              break;
            case 'box':
              torusDetailY = 4;
              break;
          }

          const torusCount = this.appStore.settings.ringsCount ?? 1;
          const ringsDiameter = this.appStore.settings.ringsDiameter ?? 0;
          const ringsDistance = (this.appStore.settings.ringsDistance ?? 1) * 100;
          let ringBefore = 0;
          const tilt = this.appStore.settings.ringsTilt ?? 0;

          if (torusCount >= 1) {
            planetGraphic.push();
            ringBefore = ringsDistance + globeDiameter + 30;
            planetGraphic.rotateX(tilt * -1);
            planetGraphic.torus(ringBefore, 4 + ringsDiameter, 48, torusDetailY);
            planetGraphic.pop();
          }
          if (torusCount >= 2) {
            planetGraphic.push();
            ringBefore = ringBefore + 20 + ringsDiameter * 2;
            planetGraphic.rotateX(tilt * 2);
            planetGraphic.rotateZ(frame * -0.025);
            planetGraphic.torus(ringBefore, ringsDiameter, 48, torusDetailY);
            planetGraphic.pop();
          }
          if (torusCount >= 3) {
            planetGraphic.push();
            ringBefore = ringBefore + 50 + ringsDiameter * 2;
            planetGraphic.rotateZ(frame * -0.1);
            planetGraphic.rotateX(tilt * 0.3);
            planetGraphic.torus(ringBefore, 11 + ringsDiameter, 48, torusDetailY);
            planetGraphic.pop();
          }
          if (torusCount >= 4) {
            planetGraphic.push();
            ringBefore = ringBefore + 20 + ringsDiameter * 2;
            planetGraphic.rotateZ(frame * -0.015);
            planetGraphic.rotateX(tilt * -1.5);
            planetGraphic.torus(ringBefore, ringsDiameter / 2, 48, torusDetailY);
            planetGraphic.pop();
          }
          planetGraphic.pop();
          planetGraphic.pop();

          const threshold = parseFloat(String(this.appStore.settings.contrast) ?? 0);
          p.shader(frontShader);
          frontShader.setUniform('tex0', planetGraphic);

          frontShader.setUniform('color1', this.hexToRgb(this.color1));
          frontShader.setUniform('color2', this.hexToRgb(this.color2));
          frontShader.setUniform('color3', this.hexToRgb(this.color3));

          frontShader.setUniform('thresholdValue', threshold);

          p.rect(0, 0, p.width, p.height);
        };
      };

      if (!back && !front && this.backLayer && this.frontLayer) {
        back = new p5(this.backLayer);
        front = new p5(this.frontLayer, document.body);
      }
    },
  },
});
</script>
