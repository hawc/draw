<template>
  <div
    :style="`
      --root-filter: ${rootFilter};
      --root-background-image: ${rootBackgroundImage};
      --content-text-shadow: ${contentTextShadow};
      --content-opacity: ${contentOpacity};
      --content-color: ${contentColor};
      --content-blend-mode: ${contentBlendMode};
    `"
    class="body"
  >
    <div
      ref="main"
      class="main"
    >
      <div
        ref="content"
        class="content"
      >
        <div class="content-inner">
          <div contenteditable>
            <h1>Hi there!</h1>
            <p>
              This tool is for emulating the worst printer you ever had. It uses CSS and
              SVG to add an unholy amount of grain and smudge to a text like you read
              right now. Of course, it is being applied to any other type of HTML content
              as well - like the picture of a duck below. If you want to play around
              with it, there is a bunch of controls in the upper right corner. Also, the
              content you are looking at right now is editable, so you are free to do
              whatever you want. Works best in Chrome.
            </p>
            <p>
              <img
                src="/public/img/duck.png"
                alt="Image of a duck"
                width="500"
              />
            </p>
            <p>
              Here comes some more text content to see how the page behaves when being
              scrolled. As I am a software developer and not an essayist, I'll stick to
              the good old Lorem Ipsum: Lorem ipsum dolor sit amet, consetetur sadipscing
              elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna
              aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo
              dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est
              Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur
              sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore
              magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo
              dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est
              Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur
              sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore
              magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo
              dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est
              Lorem ipsum dolor sit amet.
            </p>
            <hr />
            <h3>Here's the CSS output of your settings. Feel free to copy-paste!</h3>
            <div class="exportStyle">
              <pre>
:root {
  --content-text-shadow: {{ contentTextShadow }};
  --content-opacity: {{ contentOpacity }};
  --content-color: {{ contentColor }};
  --content-blend-mode: {{ contentBlendMode }};
  --root-filter: {{ rootFilter }};
  --root-background-image: {{ rootBackgroundImage }};
}
.wrapper {
  mix-blend-mode: multiply;
  will-change: filter, background-image;
  background-color: rgb(255, 255, 255);
  background-size: contain;
  filter: var(--root-filter);
  background-image: var(--root-background-image);
}
.content {
  max-width: 900px;
  margin: 0 auto;
  mix-blend-mode: var(--content-blend-mode);
  text-shadow: var(--content-text-shadow);
  color: var(--content-color);
  opacity: var(--content-opacity);
}
.content * {
  color: var(--content-color);
  border-color: var(--content-color);
}
.content img {
  filter: var(--content-blur);
}
</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import { defineComponent } from 'vue';
import { useAppStore } from '~/stores/app';

const RGB_FULL = 255;
const GRAIN_IMG_BASE_SIZE_PX = 500;

const roundToTwoDecimals = (number: number) => Math.round(number * 100) / 100;

export default defineComponent({
  data() {
    return {
      isDev: process.env.NODE_ENV === 'development',
      MAIN_ROOT: this.$refs.main,
      CONTROLS_ROOT: this.$refs.controls,
      CONTENT_ROOT: this.$refs.content,
      OVERLAY_ROOT: this.$refs.overlay,
      rootFilter: '',
      rootBackgroundImage: '',
      contentOpacity: 1,
      contentColor: 'rgba(0,0,0,1)',
      contentTextShadow: '',
      contentBlendMode: '',
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  watch: {
    'appStore.settings.blur'(blur: number) {
      if (!this.appStore.settings) {
        return;
      }
      this.setContentStyle(
        blur,
        this.appStore.settings.textLightness ?? 0,
        this.appStore.settings.brightness ?? 0,
      );
      this.setRootStyle(
        this.appStore.settings.grain ?? 0,
        this.appStore.settings.smudge ?? 0,
        this.appStore.settings.brightness ?? 0,
        blur,
      );
    },
    'appStore.settings.grain'(grain: number) {
      if (!this.appStore.settings) {
        return;
      }
      this.setRootStyle(
        grain,
        this.appStore.settings.smudge ?? 0,
        this.appStore.settings.brightness ?? 0,
        this.appStore.settings.blur ?? 0,
      );
    },
    'appStore.settings.brightness'(brightness: number) {
      if (!this.appStore.settings) {
        return;
      }
      this.setContentStyle(
        this.appStore.settings.blur ?? 0,
        this.appStore.settings.textLightness ?? 0,
        brightness,
      );
      this.setRootStyle(
        this.appStore.settings.grain ?? 0,
        this.appStore.settings.smudge ?? 0,
        brightness,
        this.appStore.settings.blur ?? 0,
      );
    },
    'appStore.settings.smudge'(smudge: number) {
      if (!this.appStore.settings) {
        return;
      }
      this.setRootStyle(
        this.appStore.settings.grain ?? 0,
        smudge,
        this.appStore.settings.brightness ?? 0,
        this.appStore.settings.blur ?? 0,
      );
    },
    'appStore.settings.textLightness'(textLightness: number) {
      if (!this.appStore.settings) {
        return;
      }
      this.setContentStyle(
        this.appStore.settings.blur ?? 0,
        textLightness,
        this.appStore.settings.brightness ?? 0,
      );
    },
  },
  mounted(): void {
    if (!this.appStore.settings) {
      return;
    }
    this.setContentStyle(
      this.appStore.settings.blur ?? 0,
      this.appStore.settings.textLightness ?? 0,
      this.appStore.settings.brightness ?? 0,
    );
    this.setRootStyle(
      this.appStore.settings.grain ?? 0,
      this.appStore.settings.smudge ?? 0,
      this.appStore.settings.brightness ?? 0,
      this.appStore.settings.blur ?? 0,
    );
  },
  methods: {
    setContentBlendMode(brightness: number) {
      this.contentBlendMode = brightness > 0.5 ? 'darken' : 'lighten';
    },
    setContentOpacity(textLightness: number) {
      const transparency = roundToTwoDecimals(textLightness / RGB_FULL);
      this.contentOpacity = transparency;
    },
    setContentColor(brightness: number) {
      const color = brightness > 0.5 ? 0 : RGB_FULL;
      this.contentColor = `rgba(${color}, ${color}, ${color}, 1)`;
    },
    setContentTextShadow(blur: number, textLightness: number, brightness: number) {
      const MAX_SHADOW_SPREAD = 0.35;
      const color = brightness > 0.5 ? 0 : RGB_FULL;
      const transparency = roundToTwoDecimals(textLightness / RGB_FULL);
      const shadow = roundToTwoDecimals(MAX_SHADOW_SPREAD * blur);
      this.contentTextShadow = `0 0 ${shadow}rem rgba(${color}, ${color}, ${color}, ${transparency}), 0 0 ${shadow / 2
        }rem rgba(${color}, ${color}, ${color}, ${transparency})`;
    },
    setRootFilter(brightness: number, blur: number) {
      const brightnessValue = roundToTwoDecimals(50 * brightness + 65);
      this.rootFilter = `blur(${roundToTwoDecimals(
        blur,
      )}px) brightness(${brightnessValue}%) grayscale(100%) contrast(5000%)`;
    },
    setRootBackgroundImage(grain: number, smudge: number, brightness: number) {
      const brightnessValue = roundToTwoDecimals(brightness);
      const grainValue = roundToTwoDecimals(1 - grain);
      const smudgeValue =
        GRAIN_IMG_BASE_SIZE_PX +
        roundToTwoDecimals(smudge) * (GRAIN_IMG_BASE_SIZE_PX * 16);
      const grainImage = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${GRAIN_IMG_BASE_SIZE_PX}' height='${GRAIN_IMG_BASE_SIZE_PX}'%3E%3Cfilter id='noise' x='0' y='0'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${grainValue}' numOctaves='3' stitchTiles='stitch'/%3E%3CfeBlend mode='multiply'/%3E%3C/filter%3E%3Cg style='filter:brightness(${brightnessValue})'%3E%3Crect height='${smudgeValue}' width='${GRAIN_IMG_BASE_SIZE_PX}' filter='url(%23noise)' opacity='1' transform='scale(1 ${smudgeValue / GRAIN_IMG_BASE_SIZE_PX
        })'/%3E%3C/g%3E%3C/svg%3E")`;
      this.rootBackgroundImage = grainImage;
    },
    setContentStyle(blur: number, textLightness: number, brightness: number) {
      this.setContentBlendMode(brightness);
      this.setContentOpacity(textLightness);
      this.setContentColor(brightness);
      this.setContentTextShadow(blur, textLightness, brightness);
      this.setRootFilter(brightness, blur);
    },
    setRootStyle(grain: number, smudge: number, brightness: number, blur: number) {
      this.setRootBackgroundImage(grain, smudge, brightness);
      this.setRootFilter(brightness, blur);
    },
  },
});
</script>

<style lang="css" scoped>
h1 {
  font-size: 7rem;
  margin: 1rem 0 0.75rem;
  line-height: 1.1;
}

p {
  margin: 0.75rem 0;
}

img {
  max-width: 100%;
}

.body {
  background: rgb(255, 255, 255);
  line-height: 1.5;
  font-size: 1.5rem;
}

.main {
  padding: 0 2rem;
  mix-blend-mode: multiply;
  will-change: filter, background-image;
  background-color: rgb(255, 255, 255);
  background-size: contain;
  filter: var(--root-filter);
  background-image: var(--root-background-image);
}

.content {
  max-width: 900px;
  margin: 0 auto;
  mix-blend-mode: var(--content-blend-mode);
  text-shadow: var(--content-text-shadow);
  color: var(--content-color);
  opacity: var(--content-opacity);
  filter: var(--content-blur);
}

.content * {
  color: var(--content-color);
  border-color: var(--content-color);
}

.content img {
  filter: var(--content-blur);
}

.content-inner {
  overflow: auto;
}

.exportStyle {
  width: 100%;
  height: max-content;
  background: rgb(255, 255, 255) !important;
  text-align: left;
  font-size: 1rem;
  padding: 0.001rem 1rem;
  margin-bottom: 1rem;
  border-radius: 6px;
  box-shadow: 0 0 10px white;
}

.exportStyle * {
  color: rgb(0, 0, 0) !important;
}

[contenteditable] {
  outline: none;
}

::selection {
  background-color: rgb(50, 50, 50);
  color: white;
}
</style>
