import { compareNames } from "./compareNames";

/** Returns a new array, A-Z by name, case-insensitive. */
export function sortByName<T extends { name: string }>(
  records: readonly T[],
): T[] {
  return [...records].sort((a, b) => compareNames(a.name, b.name));
}
