import { limitNumber } from './limitNumber';
import type { ControllerData, ControllerSetting } from '~/interfaces/Controller';
import { isNullish } from '~/store/utils/isNullish';

export interface MIDIEventData {
  setOptions: (options: ControllerData) => void;
  commitData: ControllerData;
  key: keyof ControllerData;
  degree: number;
  defaultsValue: ControllerSetting | undefined;
}

export function fireEvent({
  setOptions,
  commitData,
  key,
  degree,
  defaultsValue,
}: MIDIEventData) {
  if (key && !isNullish(defaultsValue)) {
    const num = limitNumber(degree, defaultsValue);
    if (num !== null && !isNaN(num)) {
      commitData[key] = num;
      setOptions(commitData);
    }
  }
}
