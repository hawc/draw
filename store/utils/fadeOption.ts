import type { Store } from 'pinia';
import { fireEvent } from './fireEvent';
import type { ControllerData, ControllerSetting } from '~/interfaces/Controller';

const newestTimestamp: {
  [key: string]: number;
} = {};

const FADE_EVENT_TIMEOUT = 10;

export function fadeOption(
  context: Store,
  commitData: ControllerData,
  key: keyof ControllerData,
  degree: number,
  start: boolean,
  newTimestamp: number,
  defaultsValue?: ControllerSetting,
): void {
  if (!defaultsValue) {
    console.error('No defaults value found.');

    return;
  }
  if (start) {
    newestTimestamp[key] = newTimestamp;
  }
  fireEvent({ context, commitData, key, degree, defaultsValue });

  setTimeout(() => {
    if (newestTimestamp[key] === newTimestamp && degree > 0) {
      fadeOption(context, commitData, key, degree - 1, false, newTimestamp, defaultsValue);
    }
  }, FADE_EVENT_TIMEOUT);
}
