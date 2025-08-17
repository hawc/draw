export interface ControllerSetting {
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface ControllerSettings {
  [key: string]: ControllerSetting;
}

export interface ControllerData {
  [key: string | number]: number;
}

export interface ControllerDataResponse {
  settings: ControllerData;
}
export interface MIDIData {
  channel: number;
  pitch: number;
  volume: number;
}

export interface Device {
  name: string;
  offset: MIDIData;
  useChannel: boolean;
  fadeOut: boolean;
}

export interface DeviceList {
  [key: string]: Device;
}
