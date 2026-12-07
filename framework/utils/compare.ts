export function compareUnknowns(a: unknown, b: unknown) {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;

  if (typeof a === 'string') {
    if (typeof b === 'string') {
      return compareStrings(a, b);
    } else if (typeof b === 'number') {
      return compareStrings(a, b.toString());
    }
  } else if (typeof a === 'number') {
    if (typeof b === 'number') {
      return compareNumbers(a, b);
    } else if (typeof b === 'string') {
      return compareStrings(a.toString(), b);
    }
  }
  return 0;
}

export function compareStrings(a: string | undefined | null, b: string | undefined | null) {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined || a === null) return 1;
  if (b === undefined || b === null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareNumbers(a: number | undefined | null, b: number | undefined | null) {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined || a === null) return 1;
  if (b === undefined || b === null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}
