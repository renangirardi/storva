// A fixed locale keeps the order identical on every device and in tests.
const NAME_COLLATOR = new Intl.Collator("en", { sensitivity: "base" });

/** A-Z, ignoring case. Ties fall back to the exact text, so order is stable. */
export function compareNames(a: string, b: string): number {
  const byName = NAME_COLLATOR.compare(a, b);
  if (byName !== 0) {
    return byName;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * A new array: the ones with a name first, A-Z, then the others. The sort is
 * stable, so ties and unnamed ones keep the order given (the primary-key order
 * unreadable records are read in).
 */
export function sortNamedFirst<T extends { name: string | undefined }>(
  records: readonly T[],
): T[] {
  return [...records].sort((a, b) => {
    if (a.name === undefined || b.name === undefined) {
      return Number(a.name === undefined) - Number(b.name === undefined);
    }
    return compareNames(a.name, b.name);
  });
}
