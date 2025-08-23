<template>
  <a
    :title="peerID"
    class="joystick"
    :href="link"
    target="_new"
  >
    <img
      v-if="qrcodeImage"
      :src="qrcodeImage"
      alt="QR Code"
    />
  </a>
</template>

<script lang="ts">
import PeerJS, { DataConnection } from 'peerjs';
import { mapStores } from 'pinia';
import * as QRCode from 'qrcode';
import { defineComponent } from 'vue';
import { useAppStore } from '~/stores/app';
import { getKey } from '~/utils/getKey';
import { isControllerDataResponse } from '~/utils/isControllerDataResponse';

export default defineComponent({
  props: {
    page: {
      type: String,
      required: true,
    },
  },
  data(): {
    peer: PeerJS | null;
    peerID: string;
    key: string;
    qrcodeImage: string;
    connection: DataConnection | null;
  } {
    return {
      peer: null,
      peerID: 'Connecting...',
      key: '',
      qrcodeImage: '',
      connection: null,
    };
  },
  computed: {
    ...mapStores(useAppStore),
    isProd() {
      return process.env.NODE_ENV === 'production';
    },
    link() {
      return this.isProd
        ? `https://${location.hostname}/sender/${this.page}?k=${this.key}`
        : `http://${location.hostname}:${location.port}/sender/${this.page}?k=${this.key}`;
    },
  },
  watch: {
    peerID(message): void {
      this.$emit('message', message);
    },
  },
  mounted() {
    const key = getKey();
    this.key = key;

    this.peer = new PeerJS(key, {
      host: location.hostname,
      path: '/peer',
      port: this.isProd ? 443 : 9001, // using port 443 on prod because the nginx proxy redirects wss the traffic
      secure: this.isProd,
      // debug: 3,
      config: {
        iceServers: [
          {
            urls: 'turn:openrelay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
          {
            urls: 'turn:openrelay.metered.ca:443',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
        ],
      },
    });

    this.initPeer();
  },
  methods: {
    initPeer(): void {
      this.generateQrCode(this.link);

      this.peer?.on('open', () => {
        this.peerID = `${this.peer?.id}`;

        this.peer?.on('connection', (connection) => {
          this.connection = connection;
          connection.on('open', () => {
            this.sendMessage({ settings: this.appStore.settings });
          });
          connection.on('data', (data: unknown) => {
            if (isControllerDataResponse(data)) {
              this.appStore.SET_OPTIONS(data.settings);
            }
          });
        });

        this.peer?.on('close', () => {
          console.log('Connection closed');
        });
      });
    },
    sendMessage(data = {}): void {
      if (this.connection) {
        this.connection.send(data);
      }
    },
    generateQrCode(text: string): void {
      QRCode.toDataURL(text).then((image: string) => (this.qrcodeImage = image));
    },
  },
});
</script>
