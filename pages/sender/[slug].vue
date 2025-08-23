<template>
  <div class="sender">
    <Sender
      v-if="mounted"
      is-external
    />
  </div>
</template>

<script lang="ts">
import { useRoute } from 'nuxt/app';
import { mapStores } from 'pinia';
import { defineComponent } from 'vue';
import Sender from '@/components/Sender.vue';
import { useAppStore } from '~/stores/app';

const route = useRoute();

export default defineComponent({
  name: 'DetailPage',
  components: {
    Sender,
  },
  data() {
    return {
      mounted: false,
    };
  },
  computed: {
    ...mapStores(useAppStore),
    slug: () => {
      return String(route.params.slug);
    },
  },
  async beforeMount() {
    const defaults = await import(`~/assets/${this.slug}/defaults.ts`).then(
      (defaultsImport) => defaultsImport.defaults,
    );
    this.appStore.POPULATE_STORE(defaults);
    this.mounted = true;
  },
});
</script>

<style>
body {
  background: #000;
  color: white;
}
</style>
