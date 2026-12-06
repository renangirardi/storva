import type { SessionEdit } from "./applySessionEdit";
import { findCurrentExerciseIndex } from "./findCurrentExerciseIndex";
import type { SessionExercise } from "./workoutSession";

type ExerciseState = Pick<SessionExercise, "exerciseId" | "done">;

/** Where the screen moves once an exercise is done (Scope items 3 and 4). */
export type SessionScrollTarget =
  { kind: "exercise"; exerciseId: string } | { kind: "finish" };

/**
 * The exercise an edit may move the screen on from
 * (docs/features/session-scroll-to-next-exercise.md, Scope item 1): marking an
 * exercise done or checking one of its sets, only while that exercise is the
 * current one. `null` for every other edit. Whether a set check completed the
 * exercise is known only from the stored result (`isExerciseDone`).
 */
export function scrollTriggerExerciseId(
  edit: SessionEdit,
  exercises: readonly ExerciseState[],
): string | null {
  const marksDone =
    (edit.type === "exercise-done" || edit.type === "set-done") && edit.done;
  if (!marksDone) {
    return null;
  }
  const current = exercises[findCurrentExerciseIndex(exercises)];
  return current?.exerciseId === edit.exerciseId ? edit.exerciseId : null;
}

/** Whether the exercise is present and its own `done` flag is set. */
export function isExerciseDone(
  exercises: readonly ExerciseState[],
  exerciseId: string,
): boolean {
  return exercises.some(
    (entry) => entry.exerciseId === exerciseId && entry.done,
  );
}

/**
 * The next current exercise, by the shared rule, or `Finish workout` when
 * every exercise is done (Scope item 3).
 */
export function sessionScrollTarget(
  exercises: readonly ExerciseState[],
): SessionScrollTarget {
  const index = findCurrentExerciseIndex(exercises);
  return index === -1
    ? { kind: "finish" }
    : { kind: "exercise", exerciseId: exercises[index].exerciseId };
}
