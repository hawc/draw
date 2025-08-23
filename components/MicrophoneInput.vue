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
    width: number;
    height: number;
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
      width: 0,
      height: 0,
      stream: null,
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  mounted() {
    this.initAudioInput();
  },
  beforeUnmount() {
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

      if (this.isDev) {
        this.prepareCanvas();
      }

      this.draw();
    },
    draw(): void {
      if (!this.analyser || !this.dataArray) {
        return;
      }

      this.analyser.getByteFrequencyData(this.dataArray);
      this.drawVisual = requestAnimationFrame(this.draw);

      if (this.isDev) {
        this.drawBars();
      }

      this.applySettings();
    },
    prepareCanvas(): void {
      if (this.canvas && this.canvasCtx) {
        this.width = this.canvas.width;
        this.height = this.canvas.height;

        this.canvasCtx.clearRect(0, 0, this.width, this.height);
      }
    },
    drawBars(): void {
      if (!this.canvasCtx || !this.dataArray || !this.bufferLength) {
        return;
      }

      const barWidth = this.width / this.bufferLength;
      let barHeight: number;
      let x = 0;

      if (this.isDev) {
        this.canvasCtx.fillStyle = 'rgb(0, 0, 0)';
        this.canvasCtx.fillRect(0, 0, this.width, this.height);
      }
      for (let i = 0; i < this.bufferLength; i++) {
        barHeight = this.dataArray[i]!;

        if (this.isDev) {
          this.canvasCtx.fillStyle = 'rgb(' + (barHeight + 100) + ', 50, 50)';
          this.canvasCtx.fillRect(
            x,
            this.height - barHeight / 2,
            barWidth,
            barHeight / 2,
          );
        }

        x += barWidth + 1;
      }
    },
    applySettings(): void {
      if (!this.dataArray || !this.bufferLength) {
        return;
      }

      let value: number;

      for (let i = 0; i < this.bufferLength; i++) {
        value = this.dataArray[i]!;

        const payload = {
          commitData: {},
          key: i,
          value: Math.floor(value / 2),
        };

        if (value > 0) {
          this.appStore.FIRE_EVENT(payload);
        }
      }
    },
    initAudioInput(): void {
      const audioCtx = new window.AudioContext();

      this.analyser = audioCtx.createAnalyser();
      this.analyser.minDecibels = -90;
      this.analyser.maxDecibels = -10;
      this.analyser.smoothingTimeConstant = 0.87;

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
            const source = audioCtx.createMediaStreamSource(stream);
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
  top: auto;
  width: 150px;
  height: 150px;
  transform: none;
}
</style>
