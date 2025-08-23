import type { ControllerSetting } from '~/interfaces/Controller';

export function limitNumber(number: number, options: ControllerSetting): number {
  return (
    Math.floor(
      Math.min(
        Math.max((number / 127) * options.max, options.min),
        options.max,
      ) *
        (1 / options.step),
    ) /
    (1 / options.step)
  );
}
