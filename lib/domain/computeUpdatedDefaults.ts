import type { Exercise, Measurement } from "./exercise";
import type { SessionExercise } from "./workoutSession";

export type ExerciseDefaults = Pick<Exercise, "measurement" | "defaultRestSec">;

export type UpdatedDefaultsResult =
  | { status: "updated"; defaults: ExerciseDefaults }
  | { status: "no-done-sets" }
  | { status: "kind-changed" };

function updatedLoad(
  current: Extract<Measurement, { kind: "load" }>,
  doneSets: readonly { loadKg: number; reps: number }[],
): Measurement {
  const heaviest = Math.max(...doneSets.map((set) => set.loadKg));
  // A tie at the heaviest load takes the best reps among those sets.
  const reps = Math.max(
    ...doneSets.filter((set) => set.loadKg === heaviest).map((set) => set.reps),
  );
  if (heaviest > current.defaultLoadKg) {
    // The reps come with the heavier load, even when fewer than before: they
    // are a pair that was actually lifted.
    return { kind: "load", defaultLoadKg: heaviest, defaultReps: reps };
  }
  if (heaviest === current.defaultLoadKg) {
    return {
      kind: "load",
      defaultLoadKg: current.defaultLoadKg,
      defaultReps: Math.max(current.defaultReps, reps),
    };
  }
  return current;
}

function updatedDuration(
  current: Extract<Measurement, { kind: "duration" }>,
  doneDurations: readonly number[],
): Measurement {
  return {
    kind: "duration",
    defaultDurationSec: Math.max(current.defaultDurationSec, ...doneDurations),
  };
}

/**
 * An exercise's defaults after a finished session entry (Feature Brief scope
 * item 8, amended by finish-keeps-rest-default). Only sets marked done
 * count; load, reps and duration only ever go up. Rest is not learned: it stays
 * the exercise's own `defaultRestSec`. An entry with no done set, or whose
 * exercise now has another measurement kind, changes nothing.
 */
export function computeUpdatedDefaults(
  exercise: ExerciseDefaults,
  entry: Pick<SessionExercise, "measurementKind" | "sets">,
): UpdatedDefaultsResult {
  const { measurement } = exercise;
  if (measurement.kind !== entry.measurementKind) {
    return { status: "kind-changed" };
  }
  const doneSets = entry.sets.filter((set) => set.done);
  if (doneSets.length === 0) {
    return { status: "no-done-sets" };
  }

  let next: Measurement;
  if (measurement.kind === "load") {
    next = updatedLoad(
      measurement,
      doneSets.flatMap((set) => (set.kind === "load" ? [set] : [])),
    );
  } else {
    next = updatedDuration(
      measurement,
      doneSets.flatMap((set) =>
        set.kind === "duration" ? [set.durationSec] : [],
      ),
    );
  }
  return {
    status: "updated",
    defaults: { measurement: next, defaultRestSec: exercise.defaultRestSec },
  };
}
