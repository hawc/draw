import type * as THREE from 'three';

declare module '#app' {
  interface NuxtApp {
    $three: typeof THREE
  }
}
declare module 'vue' {
  interface ComponentCustomProperties {
    $three: typeof THREE
  }
}

export { };
