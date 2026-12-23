import { isNameTaken } from "./isNameTaken";
import { parsePlannedSets } from "./parsePlannedSets";
import {
  WORKOUT_MAX_ITEMS,
  WORKOUT_MESSAGES,
  workoutInputSchema,
  workoutNameSchema,
  type Workout,
  type WorkoutInput,
} from "./workout";
import type { WorkoutFormItem } from "./workoutFormItems";

/** What the form holds: the name as typed, and the rows in on-screen order. */
export interface WorkoutFormValues {
  name: string;
  items: readonly WorkoutFormItem[];
}

export interface WorkoutFormErrors {
  name?: string;
  /** The Exercises section as a whole (none, too many, unusable ones). */
  exercises?: string;
  /** Per row, keyed by item id, so a message travels with its row. */
  sets: Readonly<Record<string, string>>;
}

export type WorkoutFormResult =
  { ok: true; input: WorkoutInput } | { ok: false; errors: WorkoutFormErrors };

export interface WorkoutFormContext {
  /** Every stored workout, for the uniqueness check. */
  existingWorkouts: readonly Pick<Workout, "id" | "name">[];
  /** Ids of every readable exercise right now. */
  exerciseIds: ReadonlySet<string>;
  /** Keys of the exercises that exist but can't be read. */
  unreadableIds?: ReadonlySet<unknown>;
  /** The workout being edited; absent on create. */
  currentId?: string;
}

/** Why a write refused a workout's exercises. */
export type UnusableExercises =
  | { status: "missing-exercises"; exerciseIds: readonly string[] }
  | {
      status: "unreadable-exercises";
      unreadableIds: readonly string[];
      missingIds: readonly string[];
    };

/** What a save attempt came to; `saved` hands control back to the screen. */
export type WorkoutSaveOutcome =
  | { status: "saved" }
  | { status: "duplicate-name" }
  | { status: "not-found" }
  | UnusableExercises;

/** Where focus goes after a failed save (Feature Brief scope item 5). */
export type WorkoutFocusTarget =
  | { field: "name" }
  | { field: "add-exercise" }
  | { field: "remove"; itemId: string }
  | { field: "sets"; itemId: string };

export function createWorkoutFormValues(): WorkoutFormValues {
  return { name: "", items: [] };
}

export function workoutToFormValues(workout: Workout): WorkoutFormValues {
  return {
    name: workout.name,
    items: workout.items.map((item) => ({
      id: item.id,
      exerciseId: item.exerciseId,
      plannedSets: String(item.plannedSets),
    })),
  };
}

export function hasNoErrors(errors: WorkoutFormErrors): boolean {
  return (
    errors.name === undefined &&
    errors.exercises === undefined &&
    Object.keys(errors.sets).length === 0
  );
}

function nameError(
  text: string,
  { existingWorkouts, currentId }: WorkoutFormContext,
): string | undefined {
  const result = workoutNameSchema.safeParse(text);
  if (!result.success) {
    return result.error.issues[0]?.message ?? WORKOUT_MESSAGES.nameRequired;
  }
  // Keeping the stored name is never a clash (two imported workouts may
  // share one); only a changed name is checked.
  const storedName = existingWorkouts.find(
    (workout) => workout.id === currentId,
  )?.name;
  if (result.data === storedName) {
    return undefined;
  }
  return isNameTaken(existingWorkouts, result.data, currentId)
    ? WORKOUT_MESSAGES.nameTaken
    : undefined;
}

function unusableExercisesMessage(
  missing: number,
  unreadable: number,
): string | undefined {
  if (unreadable === 0) {
    return missing === 0 ? undefined : WORKOUT_MESSAGES.missingExercises;
  }
  return missing === 0
    ? WORKOUT_MESSAGES.unreadableExercises
    : WORKOUT_MESSAGES.missingAndUnreadableExercises;
}

/** `Remove` of the first row whose exercise can't be used. */
function removeFirst(
  items: readonly WorkoutFormItem[],
  isUnusable: (exerciseId: string) => boolean,
): WorkoutFocusTarget {
  const first = items.find((item) => isUnusable(item.exerciseId));
  return first
    ? { field: "remove", itemId: first.id }
    : { field: "add-exercise" };
}

function exercisesError(
  items: readonly WorkoutFormItem[],
  { exerciseIds, unreadableIds = new Set() }: WorkoutFormContext,
): string | undefined {
  if (items.length === 0) {
    return WORKOUT_MESSAGES.itemsRequired;
  }
  if (items.length > WORKOUT_MAX_ITEMS) {
    return WORKOUT_MESSAGES.itemsTooMany;
  }
  const unusable = items.filter((item) => !exerciseIds.has(item.exerciseId));
  const unreadable = unusable.filter((item) =>
    unreadableIds.has(item.exerciseId),
  ).length;
  return unusableExercisesMessage(unusable.length - unreadable, unreadable);
}

/**
 * Turns the form into a valid `WorkoutInput`, or every error at once: the
 * name, the Exercises section, and one message per invalid `Sets` row.
 */
export function validateWorkoutForm(
  values: WorkoutFormValues,
  context: WorkoutFormContext,
): WorkoutFormResult {
  const sets: Record<string, string> = {};
  const items: WorkoutInput["items"] = [];
  for (const item of values.items) {
    const parsed = parsePlannedSets(item.plannedSets);
    if (parsed.ok) {
      items.push({
        id: item.id,
        exerciseId: item.exerciseId,
        plannedSets: parsed.value,
      });
    } else {
      sets[item.id] = parsed.message;
    }
  }

  const errors: WorkoutFormErrors = {
    name: nameError(values.name, context),
    exercises: exercisesError(values.items, context),
    sets,
  };
  if (!hasNoErrors(errors)) {
    return { ok: false, errors };
  }

  // Every part already passed its own check; this re-check through the
  // whole-record schema keeps that schema the single gate for a save (it
  // also refuses a repeated exercise, which the picker never produces).
  const parsed = workoutInputSchema.safeParse({ name: values.name, items });
  if (!parsed.success) {
    return {
      ok: false,
      errors: {
        exercises:
          parsed.error.issues[0]?.message ?? WORKOUT_MESSAGES.itemsRequired,
        sets: {},
      },
    };
  }
  return { ok: true, input: parsed.data };
}

/**
 * The first invalid field in on-screen order: the name, then the Exercises
 * section, then the `Sets` fields top to bottom.
 */
export function firstInvalidWorkoutField(
  errors: WorkoutFormErrors,
  values: WorkoutFormValues,
  exerciseIds: ReadonlySet<string>,
): WorkoutFocusTarget | undefined {
  if (errors.name !== undefined) {
    return { field: "name" };
  }
  if (errors.exercises !== undefined) {
    // Only the "unusable exercises" messages point at a row.
    const isAboutRows =
      errors.exercises === WORKOUT_MESSAGES.missingExercises ||
      errors.exercises === WORKOUT_MESSAGES.unreadableExercises ||
      errors.exercises === WORKOUT_MESSAGES.missingAndUnreadableExercises;
    return removeFirst(
      values.items,
      (exerciseId) => isAboutRows && !exerciseIds.has(exerciseId),
    );
  }
  const firstSets = values.items.find(
    (item) => errors.sets[item.id] !== undefined,
  );
  return firstSets ? { field: "sets", itemId: firstSets.id } : undefined;
}

/**
 * What the form shows for a save the repository refused. It may have seen an
 * exercise deleted or damaged before this window's live list did, so the ids
 * it returned decide the message and the focus.
 */
export function refusedSave(
  outcome: WorkoutSaveOutcome,
  items: readonly WorkoutFormItem[],
): { errors: WorkoutFormErrors; target: WorkoutFocusTarget } | undefined {
  if (outcome.status === "duplicate-name") {
    return {
      errors: { name: WORKOUT_MESSAGES.nameTaken, sets: {} },
      target: { field: "name" },
    };
  }
  if (outcome.status === "saved" || outcome.status === "not-found") {
    return undefined;
  }
  const [missing, unreadable] =
    outcome.status === "missing-exercises"
      ? [outcome.exerciseIds, []]
      : [outcome.missingIds, outcome.unreadableIds];
  const unusable = new Set([...missing, ...unreadable]);
  return {
    errors: {
      exercises: unusableExercisesMessage(missing.length, unreadable.length),
      sets: {},
    },
    target: removeFirst(items, (exerciseId) => unusable.has(exerciseId)),
  };
}
