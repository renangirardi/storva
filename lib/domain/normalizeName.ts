/**
 * Trims and collapses internal whitespace runs to one space. Every stored
 * exercise and workout name has gone through this, so the length and
 * uniqueness rules see the same text the lists show.
 */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}
