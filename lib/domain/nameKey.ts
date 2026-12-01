import { normalizeName } from "./normalizeName";

/**
 * The key two names are compared by for uniqueness: whitespace and case are
 * folded, accents are not (`Cafe walk` and `Café walk` are different names).
 */
export function nameKey(name: string): string {
  return normalizeName(name).toLowerCase();
}
