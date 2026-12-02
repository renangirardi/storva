import type { Exercise } from "./exercise";
import type { Workout } from "./workout";
import {
  SESSION_IN_PROGRESS,
  inProgressSessionSchema,
  type InProgressSession,
  type SessionExercise,
  type SessionSet,
} from "./workoutSession";

export type BuildWorkoutSessionResult =
  | { ok: true; session: InProgressSession }
  | { ok: false; reason: "missing-exercise" };

export interface BuildWorkoutSessionOptions {
  now: Date;
  generateId: () => string;
}

function defaultSet(exercise: Exercise, id: string): SessionSet {
  const { measurement } = exercise;
  if (measurement.kind === "load") {
    return {
      id,
      kind: "load",
      loadKg: measurement.defaultLoadKg,
      reps: measurement.defaultReps,
      done: false,
    };
  }
  return {
    id,
    kind: "duration",
    durationSec: measurement.defaultDurationSec,
    done: false,
  };
}

/**
 * A new in-progress session from a workout and the exercises' current
 * defaults (Feature Brief scope item 2): each entry snapshots its exercise and
 * gets exactly `plannedSets` pre-filled sets. Fails when any item's exercise
 * is missing. `createdAt` and `updatedAt` are set to `now` so the record can
 * be validated whole; the database hooks keep them as given.
 */
export function buildWorkoutSession(
  workout: Pick<Workout, "id" | "name" | "items">,
  exercisesById: ReadonlyMap<string, Exercise>,
  { now, generateId }: BuildWorkoutSessionOptions,
): BuildWorkoutSessionResult {
  const exercises: SessionExercise[] = [];
  for (const item of workout.items) {
    const exercise = exercisesById.get(item.exerciseId);
    if (!exercise) {
      return { ok: false, reason: "missing-exercise" };
    }
    exercises.push({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      measurementKind: exercise.measurement.kind,
      plannedSets: item.plannedSets,
      restSec: exercise.defaultRestSec,
      done: false,
      sets: Array.from({ length: item.plannedSets }, () =>
        defaultSet(exercise, generateId()),
      ),
    });
  }

  const timestamp = now.toISOString();
  const session = inProgressSessionSchema.parse({
    id: generateId(),
    status: SESSION_IN_PROGRESS,
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    exerciseIds: exercises.map((entry) => entry.exerciseId),
    exercises,
  });
  return { ok: true, session };
}
