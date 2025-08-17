import type { ControllerDataResponse } from '~/interfaces/Controller';

export function isControllerDataResponse(data: unknown): data is ControllerDataResponse {
  return Boolean(data && typeof data === 'object' && 'settings' in data && data.settings);
}
