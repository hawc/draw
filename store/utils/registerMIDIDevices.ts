export function registerMIDIDevices(midiAccess: MIDIAccess) {
  const inputs = midiAccess.inputs.values();
  const midiDevices: MIDIInput[] = [];

  for (
    let input = inputs.next();
    input && !input.done;
    input = inputs.next()
  ) {
    midiDevices.push(input.value);
  }

  return midiDevices;
}
