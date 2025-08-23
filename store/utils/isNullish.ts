export function isNullish(value: unknown): value is null | undefined {
  if (value === null || value === undefined) {
    return true;
  }

  return false;
}
