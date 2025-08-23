export function getFromLocalStorage(key: string) {
  return typeof localStorage.midiDrawSettings !== 'undefined'
    ? JSON.parse(localStorage.midiDrawSettings)[key]
    : null;
}
