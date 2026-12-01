import {
  PLANNED_SETS_DEFAULT,
  PLANNED_SETS_DIGITS_PATTERN,
  PLANNED_SETS_MAX,
  PLANNED_SETS_MIN,
} from "./workout";

export type StepDirection = -1 | 1;

function clamp(value: number): number {
  return Math.min(PLANNED_SETS_MAX, Math.max(PLANNED_SETS_MIN, value));
}

/**
 * The value the `−` / `+` buttons step from: the typed whole number clamped
 * into range, or the default when the text is empty or not plain digits
 * (Feature Brief scope item 4).
 */
export function plannedSetsStepBase(text: string): number {
  const trimmed = text.trim();
  if (!PLANNED_SETS_DIGITS_PATTERN.test(trimmed)) {
    return PLANNED_SETS_DEFAULT;
  }
  return clamp(Number(trimmed));
}

/** `25` then `−` gives `19`; `abc` then `+` gives `4`. Never leaves 1-20. */
export function stepPlannedSets(
  text: string,
  direction: StepDirection,
): string {
  return String(clamp(plannedSetsStepBase(text) + direction));
}

/**
 * `−` is unavailable only at exactly 1 and `+` only at exactly 20. Any other
 * text (empty, non-numeric, out of range) keeps both available, because the
 * step first replaces it with a value in range.
 */
export function canStepPlannedSets(
  text: string,
  direction: StepDirection,
): boolean {
  const trimmed = text.trim();
  if (!PLANNED_SETS_DIGITS_PATTERN.test(trimmed)) {
    return true;
  }
  const value = Number(trimmed);
  return direction === 1
    ? value !== PLANNED_SETS_MAX
    : value !== PLANNED_SETS_MIN;
}
