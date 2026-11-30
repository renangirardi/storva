import { normalizeExerciseName } from "./exercise";

/**
 * The key two names are compared by for uniqueness: whitespace and case are
 * folded, accents are not (`Cafe walk` and `Café walk` are different names).
 */
export function exerciseNameKey(name: string): string {
  return normalizeExerciseName(name).toLowerCase();
}
