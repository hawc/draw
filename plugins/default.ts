import * as colorscale from 'colormap/colorScale';

export default defineNuxtPlugin(async() => {
    const THREE = await import('three');

  return {
    provide: {
      colors: Object.keys(colorscale),
      shades: 40,
      three: THREE,
    },
  };
});
