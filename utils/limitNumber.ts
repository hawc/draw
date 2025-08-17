import type { ControllerSetting } from '~/interfaces/Controller';

// This function maps the option ranges to the MIDI controller ranges.
// We assume the MIDI controller returns a value between 0 and 127.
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
