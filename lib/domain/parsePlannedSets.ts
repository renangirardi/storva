import {
  PLANNED_SETS_DIGITS_PATTERN,
  plannedSetsSchema,
  WORKOUT_MESSAGES,
} from "./workout";

export type ParsedPlannedSets =
  { ok: true; value: number } | { ok: false; message: string };

/**
 * The `Sets` field's text to a planned set count. Surrounding spaces and
 * leading zeros are accepted (` 04 ` is 4).
 */
export function parsePlannedSets(text: string): ParsedPlannedSets {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { ok: false, message: WORKOUT_MESSAGES.setsRequired };
  }
  if (!PLANNED_SETS_DIGITS_PATTERN.test(trimmed)) {
    return { ok: false, message: WORKOUT_MESSAGES.setsRange };
  }
  const result = plannedSetsSchema.safeParse(Number(trimmed));
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, message: WORKOUT_MESSAGES.setsRange };
}
