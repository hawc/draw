import type { DeviceData } from './initMIDIMessageListener';
import type { ControllerSetting, ControllerSettings } from '~/interfaces/Controller';

interface ParsedMIDIPayload {
  value: number;
  key: keyof ControllerSetting;
}

export function parseMIDIPayload(
  { data }: MIDIMessageEvent,
  {
    midiKnobPosition,
    knobIdOffset,
  }: DeviceData,
  defaultsKeys: (keyof ControllerSettings)[],
) {
  if (!data?.[midiKnobPosition]) {
    throw new Error('MIDI payload incomplete.');
  }

  const knobId = data[midiKnobPosition] - knobIdOffset;
  const value = data['2'];
  const key = defaultsKeys[knobId] as keyof ControllerSetting;

  if (value === undefined || !key) {
    throw new Error('Could not get correct MIDI payload data.');
  }

  const eventData: ParsedMIDIPayload = {
    value,
    key,
  };

  return eventData;
}
