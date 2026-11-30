import type { Exercise } from "./exercise";

/** Lowercase with accents removed, so `Café` and `cafe` match each other. */
function foldForSearch(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/**
 * Keeps the exercises whose name contains `query`, ignoring case, accents and
 * leading/trailing spaces. A blank query keeps everything.
 */
export function filterExercisesByName<T extends Pick<Exercise, "name">>(
  exercises: readonly T[],
  query: string,
): T[] {
  const needle = foldForSearch(query.trim());
  if (needle === "") {
    return [...exercises];
  }
  return exercises.filter((exercise) =>
    foldForSearch(exercise.name).includes(needle),
  );
}
