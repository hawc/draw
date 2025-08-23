import { defineNuxtPlugin } from 'nuxt/app';

export default defineNuxtPlugin(({ $pinia }) => {
  return {
    provide: {
      store: useAppStore($pinia),
    },
  };
});
