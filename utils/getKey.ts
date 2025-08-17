export function getKey(): string {
  return Math.floor(Math.random() * 2 ** 18)
    .toString(36)
    .padStart(4, '0')
    .toString();
}
