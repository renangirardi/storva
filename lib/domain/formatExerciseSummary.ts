import type { Exercise } from "./exercise";
import { formatLoadKg } from "./formatLoadKg";
import { formatReps } from "./formatReps";
import { formatRestSeconds } from "./formatRestSeconds";
import { formatSeconds } from "./formatSeconds";

/** `12.5 kg x 10 reps · rest 90s` or `30:00 · rest 60s`. */
export function formatExerciseSummary(
  exercise: Pick<Exercise, "measurement" | "defaultRestSec">,
): string {
  const { measurement } = exercise;
  const defaults =
    measurement.kind === "load"
      ? `${formatLoadKg(measurement.defaultLoadKg)} x ${formatReps(measurement.defaultReps)}`
      : formatSeconds(measurement.defaultDurationSec);
  return `${defaults} · ${formatRestSeconds(exercise.defaultRestSec)}`;
}
