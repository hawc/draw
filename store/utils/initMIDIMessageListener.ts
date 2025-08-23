import { DEVICES } from './devices';

export interface DeviceData {
  midiKnobPosition: number;
  knobIdOffset: number;
  fadeOut: boolean;
}

type MIDIMessageCallback = (event: MIDIMessageEvent, deviceData: DeviceData) => void;

export function initMIDIMessageListener(midiDevices: MIDIInput[], callback: MIDIMessageCallback) {
  for (const input of midiDevices) {
    const deviceId = input.id;
    const device = DEVICES[deviceId.toString()] ?? DEVICES['0'];

    if (!device) {
      throw new Error(`No settings found for device ${deviceId}.`);
    }

    const deviceData: DeviceData = {
      midiKnobPosition: device.useChannel ? 0 : 1,
      knobIdOffset:
        device.offset[device.useChannel ? 'channel' : 'pitch'],
      fadeOut: device.fadeOut,
    };

    input.addEventListener(
      'midimessage',
      (event: MIDIMessageEvent) =>
        callback(event, deviceData),
    );
  }
}
