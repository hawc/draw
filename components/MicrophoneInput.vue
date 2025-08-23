<template>
  <div>
    <canvas
      ref="visualizer"
      :hidden="!isDev"
      class="audioCanvas"
    ></canvas>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import { defineComponent } from 'vue';
import { useAppStore } from '~/stores/app';

export default defineComponent({
  data(): {
    isDev: boolean;
    analyser: AnalyserNode | null;
    canvas: HTMLCanvasElement | null;
    canvasCtx: CanvasRenderingContext2D | null;
    drawVisual: number | null;
    bufferLength: number | null;
    dataArray: Uint8Array | null;
    WIDTH: number;
    HEIGHT: number;
    stream: MediaStream | null;
  } {
    return {
      isDev: process.env.NODE_ENV === 'development',
      analyser: null,
      canvas: null,
      canvasCtx: null,
      drawVisual: null,
      bufferLength: null,
      dataArray: null,
      WIDTH: 0,
      HEIGHT: 0,
      stream: null,
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  mounted() {
    this.initAudioInput();
  },
  beforeDestroy() {
    this.stream?.getTracks().forEach((track) => {
      track.stop();
    });
  },
  methods: {
    visualize(): void {
      if (!this.analyser) {
        return;
      }
      this.analyser.fftSize = 32;
      this.bufferLength = this.analyser?.frequencyBinCount;
      this.dataArray = new Uint8Array(this.bufferLength);
      if (this.isDev && this.canvas && this.canvasCtx) {
        this.WIDTH = this.canvas.width;
        this.HEIGHT = this.canvas.height;

        this.canvasCtx.clearRect(0, 0, this.WIDTH, this.HEIGHT);
      }
      this.drawBars();
    },
    drawBars(): void {
      if (!this.analyser || !this.canvasCtx || !this.dataArray || !this.bufferLength) {
        return;
      }
      this.drawVisual = requestAnimationFrame(this.drawBars);

      this.analyser.getByteFrequencyData(this.dataArray);

      const barWidth = this.WIDTH / this.bufferLength;
      let barHeight: number;
      let x = 0;

      if (this.isDev) {
        this.canvasCtx.fillStyle = 'rgb(0, 0, 0)';
        this.canvasCtx.fillRect(0, 0, this.WIDTH, this.HEIGHT);
      }
      for (let i = 0; i < this.bufferLength; i++) {
        barHeight = this.dataArray[i]!;

        if (this.isDev) {
          this.canvasCtx.fillStyle = 'rgb(' + (barHeight + 100) + ', 50, 50)';
          this.canvasCtx.fillRect(
            x,
            this.HEIGHT - barHeight / 2,
            barWidth,
            barHeight / 2,
          );
        }

        x += barWidth + 1;

        const payload = {
          commitData: {},
          key: i,
          value: Math.floor(barHeight / 2),
        };
        if (barHeight > 0) {
          this.appStore.FIRE_EVENT(payload);
        }
      }
    },
    initAudioInput(): void {
      const audioCtx = new window.AudioContext();
      let source;

      this.analyser = audioCtx.createAnalyser();
      this.analyser.minDecibels = -90;
      this.analyser.maxDecibels = -10;
      this.analyser.smoothingTimeConstant = 0.85;

      this.canvas = this.$refs.visualizer as HTMLCanvasElement;
      this.canvasCtx = this.canvas.getContext('2d');

      if (navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((stream: MediaStream) => {
            if (!this.analyser) {
              return;
            }

            this.stream = stream;
            source = audioCtx.createMediaStreamSource(stream);
            source.connect(this.analyser);
            this.visualize();
          })
          .catch((err: Error) => console.error(`The following error occured: ${err}`));
      } else {
        console.error('getUserMedia not supported on this browser.');
      }
    },
  },
});
</script>

<style scoped>
.audioCanvas {
  border: 2px solid white;
  z-index: 500;
  position: absolute;
  bottom: 0;
  left: 0;
  top: auto !important;
  width: 150px !important;
  height: 150px !important;
  transform: none !important;
}
</style>
