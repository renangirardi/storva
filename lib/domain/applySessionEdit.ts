import {
  SESSION_MAX_SETS,
  SESSION_MIN_SETS,
  type InProgressSession,
  type SessionExercise,
  type SessionSet,
} from "./workoutSession";

/**
 * One change made on the session screen (Feature Brief scope items 4-7).
 * Entries are addressed by `exerciseId` (unique within a session) and sets by
 * their `id`, so an edit still lands on the right set after another window
 * added or removed sets.
 */
export type SessionEdit =
  | { type: "load"; exerciseId: string; setId: string; loadKg: number }
  | { type: "reps"; exerciseId: string; setId: string; reps: number }
  | {
      type: "duration";
      exerciseId: string;
      setId: string;
      durationSec: number;
    }
  | { type: "set-done"; exerciseId: string; setId: string; done: boolean }
  | { type: "exercise-done"; exerciseId: string; done: boolean }
  | { type: "rest"; exerciseId: string; restSec: number }
  | { type: "add-set"; exerciseId: string }
  | { type: "remove-last-set"; exerciseId: string };

function allSetsDone(sets: readonly SessionSet[]): boolean {
  return sets.every((set) => set.done);
}

export function canAddSet(entry: Pick<SessionExercise, "sets">): boolean {
  return entry.sets.length < SESSION_MAX_SETS;
}

export function canRemoveLastSet(
  entry: Pick<SessionExercise, "sets">,
): boolean {
  return entry.sets.length > SESSION_MIN_SETS;
}

function updateSet(
  entry: SessionExercise,
  setId: string,
  change: (set: SessionSet) => SessionSet | null,
): SessionExercise | null {
  const index = entry.sets.findIndex((set) => set.id === setId);
  if (index === -1) {
    return null;
  }
  const next = change(entry.sets[index]);
  if (!next) {
    return null;
  }
  const sets = entry.sets.with(index, next);
  return { ...entry, sets };
}

/**
 * The entry's `done` after a set's done flag, or the set list, changed: done
 * once every set is done, not done once an undone set exists. A manual
 * `Mark exercise done` with sets still open survives checking another set.
 */
function withAutoDone(
  entry: SessionExercise,
  { setUnchecked }: { setUnchecked: boolean },
): SessionExercise {
  if (setUnchecked) {
    return { ...entry, done: false };
  }
  return { ...entry, done: entry.done || allSetsDone(entry.sets) };
}

function applyToEntry(
  entry: SessionExercise,
  edit: SessionEdit,
  createId: () => string,
): SessionExercise | null {
  switch (edit.type) {
    case "load":
      return updateSet(entry, edit.setId, (set) =>
        set.kind === "load" ? { ...set, loadKg: edit.loadKg } : null,
      );
    case "reps":
      return updateSet(entry, edit.setId, (set) =>
        set.kind === "load" ? { ...set, reps: edit.reps } : null,
      );
    case "duration":
      return updateSet(entry, edit.setId, (set) =>
        set.kind === "duration"
          ? { ...set, durationSec: edit.durationSec }
          : null,
      );
    case "set-done": {
      const updated = updateSet(entry, edit.setId, (set) => ({
        ...set,
        done: edit.done,
      }));
      return updated && withAutoDone(updated, { setUnchecked: !edit.done });
    }
    case "exercise-done":
      return { ...entry, done: edit.done };
    case "rest":
      return { ...entry, restSec: edit.restSec };
    case "add-set": {
      if (!canAddSet(entry)) {
        return null;
      }
      const last = entry.sets[entry.sets.length - 1];
      const added: SessionSet = { ...last, id: createId(), done: false };
      return { ...entry, sets: [...entry.sets, added], done: false };
    }
    case "remove-last-set": {
      if (!canRemoveLastSet(entry)) {
        return null;
      }
      const remaining = { ...entry, sets: entry.sets.slice(0, -1) };
      return withAutoDone(remaining, { setUnchecked: false });
    }
  }
}

/**
 * The session after one edit, or `null` when the edit no longer applies (its
 * exercise or set is gone, the set has another kind, or a set limit is
 * reached). Values are assumed already validated; the repository re-checks
 * the whole record with the schema before writing. Pure: `createId` supplies
 * the id of an added set.
 */
export function applySessionEdit(
  session: InProgressSession,
  edit: SessionEdit,
  createId: () => string = () => crypto.randomUUID(),
): InProgressSession | null {
  const index = session.exercises.findIndex(
    (entry) => entry.exerciseId === edit.exerciseId,
  );
  if (index === -1) {
    return null;
  }
  const entry = applyToEntry(session.exercises[index], edit, createId);
  if (!entry) {
    return null;
  }
  return { ...session, exercises: session.exercises.with(index, entry) };
}
