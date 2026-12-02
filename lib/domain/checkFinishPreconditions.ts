import { SESSION_MESSAGES, type SessionExercise } from "./workoutSession";

type SessionSets = { exercises: readonly Pick<SessionExercise, "sets">[] };

export type FinishPrecondition =
  | { ok: true }
  | { ok: false; reason: "invalid-fields" | "no-done-sets"; message: string };

function allSets(session: SessionSets) {
  return session.exercises.flatMap((entry) => entry.sets);
}

export function countUndoneSets(session: SessionSets): number {
  return allSets(session).filter((set) => !set.done).length;
}

/**
 * Whether `Finish workout` may open its confirmation (Feature Brief scope
 * item 8). An invalid field wins over "no set done": the field has to be
 * fixed either way, and focus goes to it.
 */
export function checkFinishPreconditions(
  session: SessionSets,
  { hasInvalidField }: { hasInvalidField: boolean },
): FinishPrecondition {
  if (hasInvalidField) {
    return {
      ok: false,
      reason: "invalid-fields",
      message: SESSION_MESSAGES.fixFieldsBeforeFinish,
    };
  }
  if (!allSets(session).some((set) => set.done)) {
    return {
      ok: false,
      reason: "no-done-sets",
      message: SESSION_MESSAGES.noSetDone,
    };
  }
  return { ok: true };
}

export function finishConfirmationMessage(session: SessionSets): string {
  const base =
    "Finish this workout? Exercise defaults will be updated from the sets marked done.";
  const undone = countUndoneSets(session);
  if (undone === 0) {
    return base;
  }
  const sets = undone === 1 ? "1 set is" : `${undone} sets are`;
  return `${base} ${sets} not marked done and won't count.`;
}
