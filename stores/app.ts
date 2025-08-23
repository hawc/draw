import { defineStore } from 'pinia';
import type { ControllerData, ControllerSetting, ControllerSettings } from '~/interfaces/Controller';
import { fadeOption } from '~/store/utils/fadeOption';
import { fireEvent } from '~/store/utils/fireEvent';
import { getDefaultSettings } from '~/store/utils/getDefaultSettings';
import { initMIDIMessageListener, type DeviceData } from '~/store/utils/initMIDIMessageListener';
import { isNullish } from '~/store/utils/isNullish';
import { parseMIDIPayload } from '~/store/utils/parseMIDIPayload';
import { registerMIDIDevices } from '~/store/utils/registerMIDIDevices';
import { requestMIDIAccess } from '~/store/utils/requestMIDIAccess';

interface MessagePayload {
  commitData: ControllerData;
  key: keyof ControllerData;
  value: number;
}

interface State {
  defaults: ControllerSettings;
  defaultsKeys: (keyof ControllerSettings)[];
  settings: ControllerData | null;
  stopMultiplicator: number;
  populated: boolean;
}

export const useAppStore = defineStore('app', {
  state: (): State => ({
    defaults: {},
    defaultsKeys: [],
    settings: null,
    stopMultiplicator: 1,
    populated: false,
  }),
  actions: {
    SET_OPTIONS(payload: ControllerData) {
      const optionKeys = Object.keys(payload);

      optionKeys.forEach((optionKey: string) => {
        if (!this.settings || !optionKey || isNullish(payload[optionKey])) {
          return;
        }

        this.settings[optionKey] = payload[optionKey];
      });

      localStorage.midiDrawSettings = JSON.stringify(payload);
    },
    // TODO: Connection should be handled inside Sender component.
    ADD_MIDI_CONTROLLER(): void {
      const midiReady = (midi: MIDIAccess): void => {
        midi.addEventListener(
          'statechange',
          (event: MIDIConnectionEvent): void =>
            initDevices(event.target as MIDIAccess),
        );
        initDevices(midi);
      };

      let midiDevices = [];

      const initDevices = (midi: MIDIAccess): void => {
        midiDevices = registerMIDIDevices(midi);
        initMIDIMessageListener(midiDevices, midiMessageReceived);
      };

      const midiMessageReceived = (
        event: MIDIMessageEvent,
        deviceData: DeviceData,
      ): void => {
        const {
          value,
          key,
        } = parseMIDIPayload(event, deviceData, this.defaultsKeys);
        const commitData = {} as ControllerData;
        if (key !== undefined) {
          if (deviceData.fadeOut) {
            // checking if value is > 0, so we don't reset setting to 0 after button is released
            if (value > 0) {
              fadeOption(this, commitData, key, value, true, +new Date(), this.defaults[key]);
            }
          } else {
            fireEvent({ setOptions: this.SET_OPTIONS, commitData, key, degree: value, defaultsValue: this.defaults[key] });
          }
        }
      };

      requestMIDIAccess().then((midiAccess) => {
        midiReady(midiAccess);
      });
    },
    FIRE_EVENT(payload: MessagePayload): void {
      if (!this.settings) {
        console.error('No settings.');

        return;
      }
      const key = Object.keys(this.settings)[Number(payload.key)] as keyof ControllerSetting;
      if (key) {
        fireEvent({ setOptions: this.SET_OPTIONS, commitData: payload.commitData, key, degree: payload.value, defaultsValue: this.defaults[key] });
      }
    },

    SET_STOP_MULTIPLICATOR(multiplicator: number): void {
      this.stopMultiplicator = multiplicator;
    },
    // Store needs to be populated on every page to create the settings object.
    // TODO: move to plugin
    POPULATE_STORE(payload: ControllerSettings): void {
      this.settings = getDefaultSettings(payload);
      this.defaults = payload;
      this.defaultsKeys = Object.keys(payload);
      this.populated = true;
    },
  },
});
