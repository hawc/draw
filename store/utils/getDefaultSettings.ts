import { getFromLocalStorage } from './getFromLocalStorage';
import type { ControllerData, ControllerSettings } from '~/interfaces/Controller';
import { isNullish } from '~/store/utils/isNullish';

export function getDefaultSettings(data: ControllerSettings): ControllerData {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      const parsedValue = getFromLocalStorage(key);

      return [
        key,
        isNullish(parsedValue) ? value.default : parsedValue,
      ];
    }),
  );
}
