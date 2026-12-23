import { z } from "zod";
import {
  defaultRestSecSchema,
  durationMeasurementSchema,
  exerciseNameSchema,
  loadMeasurementSchema,
} from "./exercise";
import {
  plannedSetsSchema,
  WORKOUT_MAX_ITEMS,
  WORKOUT_MIN_ITEMS,
  workoutNameSchema,
} from "./workout";

// Limits from the workout-session Feature Brief (scope items 1 and 6). The
// numeric ranges of a set are the exercise schema's, reused below rather than
// copied, so a value the session stores is always one an exercise accepts.
export const SESSION_MIN_SETS = 1;
export const SESSION_MAX_SETS = 20;
export const SESSION_MIN_EXERCISES = WORKOUT_MIN_ITEMS;
export const SESSION_MAX_EXERCISES = WORKOUT_MAX_ITEMS;

export const SESSION_IN_PROGRESS = "in-progress";
export const SESSION_FINISHED = "finished";

/** How a session was finished (workout-history scope item 1). */
export const FINISHED_BY = ["finish", "expiry"] as const;
export type FinishedBy = (typeof FINISHED_BY)[number];

export const loadSetSchema = z.object({
  id: z.uuid(),
  kind: z.literal("load"),
  loadKg: loadMeasurementSchema.shape.defaultLoadKg,
  reps: loadMeasurementSchema.shape.defaultReps,
  done: z.boolean(),
});

export const durationSetSchema = z.object({
  id: z.uuid(),
  kind: z.literal("duration"),
  durationSec: durationMeasurementSchema.shape.defaultDurationSec,
  done: z.boolean(),
});

export const sessionSetSchema = z.discriminatedUnion("kind", [
  loadSetSchema,
  durationSetSchema,
]);

function setsMatchKind(entry: {
  measurementKind: string;
  sets: readonly { kind: string }[];
}): boolean {
  return entry.sets.every((set) => set.kind === entry.measurementKind);
}

/**
 * One exercise of a session. `exerciseName`, `measurementKind` and
 * `plannedSets` are snapshots taken at start; `restSec` starts as the
 * exercise's rest and can be edited. Set numbers are array positions.
 */
export const sessionExerciseSchema = z
  .object({
    exerciseId: z.uuid(),
    exerciseName: exerciseNameSchema,
    measurementKind: z.enum(["load", "duration"]),
    plannedSets: plannedSetsSchema,
    restSec: defaultRestSecSchema,
    done: z.boolean(),
    sets: z.array(sessionSetSchema).min(SESSION_MIN_SETS).max(SESSION_MAX_SETS),
  })
  .refine(setsMatchKind, {
    error: "Every set must match the exercise's measurement kind.",
    path: ["sets"],
  });

const sessionFields = {
  id: z.uuid(),
  workoutId: z.uuid(),
  workoutName: workoutNameSchema,
  startedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  exerciseIds: z.array(z.uuid()),
  exercises: z
    .array(sessionExerciseSchema)
    .min(SESSION_MIN_EXERCISES)
    .max(SESSION_MAX_EXERCISES),
};

const inProgressSessionObject = z.object({
  ...sessionFields,
  status: z.literal(SESSION_IN_PROGRESS),
  // Present-but-undefined is allowed so a spread of a finished record with
  // `finishedAt: undefined` is not a special case; any value is refused.
  finishedAt: z.undefined().optional(),
  // Only a finished record says how it ended (workout-history scope item 1).
  finishedBy: z.undefined().optional(),
});

const finishedSessionObject = z.object({
  ...sessionFields,
  status: z.literal(SESSION_FINISHED),
  // Not compared with `startedAt`: a device clock change must never make a
  // session unsaveable (Feature Brief scope item 1).
  finishedAt: z.iso.datetime(),
  // Optional: records finished before workout-history have none, and then no
  // duration is shown (workout-history scope items 1 and 4a).
  finishedBy: z.enum(FINISHED_BY).optional(),
});

// `exerciseIds` feeds the multiEntry index that `exercise-management`'s delete
// check reads, so it must mirror `exercises` exactly.
function exerciseIdsMatchEntries(session: {
  exerciseIds: readonly string[];
  exercises: readonly { exerciseId: string }[];
}): boolean {
  const { exerciseIds, exercises } = session;
  return (
    exerciseIds.length === exercises.length &&
    exerciseIds.every((id, index) => id === exercises[index].exerciseId) &&
    new Set(exerciseIds).size === exerciseIds.length
  );
}

const EXERCISE_IDS_ISSUE = {
  error: "exerciseIds must list every entry's exerciseId, in order, once.",
  path: ["exerciseIds"],
};

/**
 * A stored `workout_sessions` record (Feature Brief scope item 1): the
 * in-progress session while it runs, and the history record once finished.
 * Every write to `workout_sessions` passes through this schema.
 */
export const workoutSessionSchema = z
  .discriminatedUnion("status", [
    inProgressSessionObject,
    finishedSessionObject,
  ])
  .refine(exerciseIdsMatchEntries, EXERCISE_IDS_ISSUE);

/** The in-progress branch alone, for writers that must not finish a session. */
export const inProgressSessionSchema = inProgressSessionObject.refine(
  exerciseIdsMatchEntries,
  EXERCISE_IDS_ISSUE,
);

/** The finished branch alone: a readable history entry (workout-history). */
export const finishedSessionSchema = finishedSessionObject.refine(
  exerciseIdsMatchEntries,
  EXERCISE_IDS_ISSUE,
);

export type WorkoutSession = z.infer<typeof workoutSessionSchema>;
export type InProgressSession = z.infer<typeof inProgressSessionObject>;
export type FinishedSession = z.infer<typeof finishedSessionObject>;
export type SessionExercise = z.infer<typeof sessionExerciseSchema>;
export type SessionSet = z.infer<typeof sessionSetSchema>;
export type LoadSet = z.infer<typeof loadSetSchema>;
export type DurationSet = z.infer<typeof durationSetSchema>;

export const SESSION_MESSAGES = {
  maxSetsHint: `An exercise can have at most ${SESSION_MAX_SETS} sets.`,
  workoutGone: "This workout no longer exists.",
  missingExercise:
    "This workout has a missing exercise. Edit the workout before starting it.",
  unreadableExercise:
    "This workout has an unreadable exercise. Edit the workout before starting it.",
  unreadableWorkout:
    "This workout can't be read, so it can't be started. Delete it in Workouts instead.",
  startFailed: "Couldn't start the workout. Try again.",
  saveFailed: "Couldn't save your last change. Try again.",
  changeNotSaved: "Your last change wasn't saved.",
  fixFieldsBeforeFinish: "Fix the highlighted fields before finishing.",
  noSetDone: "Mark at least one set done, or discard the workout.",
  finishFailed: "Couldn't finish the workout. Try again.",
  alreadyEnded:
    "This workout was already finished or discarded in another window.",
  discardFailed: "Couldn't discard the workout. Try again.",
  discardConfirmation:
    "Discard this workout? The sets you entered will be lost. Exercise defaults stay as they are.",
  noWorkoutInProgress: "No workout in progress.",
  workoutSaved: "Workout saved.",
} as const;
