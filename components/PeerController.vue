<template>
  <div></div>
</template>

<script lang="ts">
import PeerJS, { DataConnection } from 'peerjs';
import { mapStores } from 'pinia';
import { defineComponent } from 'vue';
import type { ControllerData } from '~/interfaces/Controller';
import { useAppStore } from '~/stores/app';
import { getKey } from '~/utils/getKey';
import { isControllerDataResponse } from '~/utils/isControllerDataResponse';

export default defineComponent({
  data(): {
    peer: PeerJS | null;
    connection: DataConnection | null;
    controlSettings: ControllerData;
  } {
    return {
      peer: null,
      connection: null,
      controlSettings: {},
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  watch: {
    controlSettings: {
      deep: true,
      handler(settings) {
        this.appStore.SET_OPTIONS(settings);
        this.sendMessage({ settings });
      },
    },
    settings: {
      deep: true,
      handler(settings) {
        this.controlSettings = JSON.parse(JSON.stringify(settings));
      },
    },
  },
  mounted() {
    this.peer = new PeerJS(getKey(), {
      host: location.hostname,
      path: '/peer',
      port: process.env.NODE_ENV === 'production' ? 443 : 9001, // using port 443 on prod because the nginx proxy redirects the wss traffic
      secure: process.env.NODE_ENV === 'production',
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
    showCallContent(): void {
      this.$emit('message', 'Please connect.');
    },
    sendMessage(data = {}): void {
      if (this.connection) {
        this.connection.send(data);
      }
    },
    resetStoreSettings(): void {
      // We need to clear the store to refresh the DOM
      // TODO: Only pre-populate store on renderer side
      const resetSettings = JSON.parse(JSON.stringify(this.appStore.settings));
      Object.keys(resetSettings).forEach(
        (key) => (resetSettings[key] = null),
      );
      this.appStore.SET_OPTIONS(resetSettings);
    },
    connectPeers(): void {
      const url = new URL(window.location.href);
      const code = url.searchParams.get('k');
      if (code) {
        const connection = this.peer?.connect(code);

        if (!connection) {
          return;
        }

        this.connection = connection;
        this.connection.on('open', () => {
          this.resetStoreSettings();

          this.connection?.on('data', (data: unknown) => {
            if (isControllerDataResponse(data)) {
              const settingsData = data.settings;
              this.appStore.SET_OPTIONS(settingsData);
              this.controlSettings = settingsData;
            }
          });

          this.connection?.on('close', () => {
            this.showCallContent();
          });

          this.$emit('message', "You're connected.");
        });
        this.connection.on('error', (error: Error) => {
          console.error('Error connecting: ', error);
        });
      }
    },
    call(): void {
      this.connectPeers();
    },
    recall(): void {
      const connection = this.peer?.reconnect();

      if (connection) {
        this.connection = connection;
        this.$emit('message', "You're connected.");
      }
    },
    hangUp(): void {
      this.connection?.close();
      this.showCallContent();
    },
    initPeer(): void {
      this.peer?.on('open', () => {
        this.$emit('message', 'Please connect.');
        this.call();

        this.peer?.on('close', () => {
          this.showCallContent();
        });

        this.peer?.on('disconnected', () => {
          this.$emit('message', 'You are Disconnected. Please reload.');
        });
      });

      this.peer?.on('error', (data: Error) => {
        console.error(data);
      });
    },
  },
});
</script>
