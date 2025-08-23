import colorscale from 'colormap/colorScale';
import type { ControllerSettings } from '~/interfaces/Controller';
const colors = Object.keys(colorscale);

const textures: string[] = ['mercury', 'venus', 'earth', 'moon', 'mars'];

const defaults: ControllerSettings = {
  diameter: {
    min: 1,
    max: 170,
    step: 1,
    default: 20,
  },
  rings: {
    min: 0,
    max: 4,
    step: 1,
    default: 1,
  },
  ringsDiameter: {
    min: 1,
    max: 20,
    step: 0.1,
    default: 3,
  },
  ringsDistance: {
    min: 0,
    max: 1,
    step: 0.01,
    default: 0.2,
  },
  ringsTilt: {
    min: 0,
    max: 1,
    step: 0.01,
    default: 1,
  },
  pixelation: {
    min: 0.2,
    max: 1.5,
    step: 0.1,
    default: 1,
  },
  rotationSpeed: {
    min: 1,
    max: 15,
    step: 0.1,
    default: 2,
  },
  colorScheme: {
    min: 0,
    max: colors.length - 1,
    step: 1,
    default: 14,
  },
  contrast: {
    min: 0,
    max: 1,
    step: 0.01,
    default: 0.35,
  },
  texture: {
    min: 0,
    max: textures.length - 1,
    step: 1,
    default: 1,
  },
};

export { defaults, textures };
