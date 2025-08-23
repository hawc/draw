<template>
  <div>
    <main
      v-if="receiverReady"
      class="mainClass"
    >
      <Suspense>
        <component
          :is="Renderer"
          v-if="Renderer"
        />
        <template #fallback>
          Loading…
        </template>
      </Suspense>
    </main>
    <Receiver
      v-if="slug"
      :page="slug"
      @ready="ready"
    />
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import MicrophoneInput from '@/components/MicrophoneInput.vue';
import Receiver from '@/components/Receiver.vue';
const route = useRoute();
const modules = import.meta.glob('@/components/**/Renderer.vue');

export default defineComponent({
  name: 'IndexPage',
  components: {
    MicrophoneInput,
    Receiver,
  },
  data() {
    return {
      receiverReady: false,
      pageName: '',
      Renderer: null as unknown,
    };
  },
  computed: {
    slug: () => {
      return String(route.params.slug);
    },
  },
  watch: {
    '$route.params.slug': {
      immediate: true,
      handler(slug: string) {
        this.loadRenderer(slug);
      },
    },
  },
  methods: {
    async loadRenderer(slug: string) {
      const key = `/components/${slug}/Renderer.vue`;
      const loader = modules[key] as any;

      this.Renderer = loader ? (await loader()).default : null;
    },
    ready() {
      this.receiverReady = true;
    },
  },
});
</script>
