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
