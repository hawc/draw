export async function requestMIDIAccess() {
  if (!('requestMIDIAccess' in navigator)) {
    throw new Error('MIDI API not available.');
  }

  try {
    const midiAccess = await navigator.requestMIDIAccess();

    return midiAccess;
  } catch (error) {
    throw new Error('MIDI access not granted.');
  }
}
