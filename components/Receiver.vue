<template>
  <div>
    <div v-if="mounted">
      <MicrophoneInput v-if="useAudio" />
      <Sender :use-external="useExternal">
        <label
          for="useExternal"
          class="checkboxLabel"
        >
          <input
            id="useExternal"
            type="checkbox"
            @change="useExternal = !useExternal"
          />
          {{ getTranslation("useExternal") }}
        </label>
        <label
          for="useAudio"
          class="checkboxLabel"
        >
          <input
            id="useAudio"
            type="checkbox"
            @change="useAudio = !useAudio"
          />
          {{ getTranslation("useAudio") }}
        </label>
        <div v-if="useExternal">
          <PeerClient
            :page="page"
            @message="setMessage"
          />
        </div>
      </Sender>
    </div>
  </div>
</template>

<script lang="ts">
import { mapStores } from 'pinia';
import { defineComponent } from 'vue';
import MicrophoneInput from './MicrophoneInput.vue';
import PeerClient from './PeerClient.vue';
import Sender from './Sender.vue';
import { getTranslation } from '~/utils/translations';
import { useAppStore } from '~/stores/app';

export default defineComponent({
  components: {
    MicrophoneInput,
    Sender,
    PeerClient,
  },
  props: {
    page: {
      type: String,
      required: true,
    },
  },
  data(): {
    useExternal: boolean;
    useAudio: boolean;
    peerID: string;
    mounted: boolean;
  } {
    return {
      useExternal: false,
      useAudio: false,
      peerID: '',
      mounted: false,
    };
  },
  computed: {
    ...mapStores(useAppStore),
  },
  async beforeMount() {
    const defaults = await import(`~/assets/${this.page}/defaults.ts`).then(
      (defaultsImport) => defaultsImport.defaults,
    );
    this.appStore.POPULATE_STORE(defaults);
    this.mounted = true;
    this.$emit('ready');
  },
  methods: {
    getTranslation,
    setMessage(message: string): void {
      this.peerID = message;
    },
  },
});
</script>

<style scoped>
.checkboxLabel {
  display: block;
  font-size: 16px;
  margin-bottom: 8px;
}
</style>
