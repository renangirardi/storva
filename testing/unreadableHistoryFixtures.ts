import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import { historyPushDay } from "./historyFixtures";
import { putRawRecord } from "./rawIndexedDb";
import { localTime, withEntry, loadSet } from "./sessionFixtures";

/** The unreadable-session-records Brief's texts. */
export const UNKNOWN_STATUS_TEXT =
  "storva can't tell if this workout was finished, so its sets can't be shown. Nothing has been deleted.";
export const FINISHED_TEXT =
  "storva can't read this finished workout, so its sets can't be shown. Nothing has been deleted.";
export const NOT_FOUND_TEXT = "This workout isn't in your history.";
export const DELETED_TEXT = "Deleted from history.";
export const EMPTY_TEXT = "No finished workouts yet.";
export const DELETE_FAILED_TEXT = "Couldn't delete the workout. Try again.";
export const ROW_DELETE = "Delete from history, workout that can't be read";

export const LEG_DAY_START = localTime(2026, 11, 1, 18, 0);

/** The Brief's `Push day`: readable, started 30 Nov 2026, 18:05. */
export function pushDay(): FinishedSession {
  return historyPushDay().session;
}

/** The Brief's `Leg day`, readable until `damage` is applied. */
export function legDay(
  damage: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    ...historyPushDay({ startedAt: LEG_DAY_START }).session,
    workoutName: "Leg day",
    ...damage,
  };
}

/** `Leg day` with `reps: 0` in a set, its status still `finished`. */
export function legDayZeroReps(
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const session = historyPushDay({ startedAt: LEG_DAY_START }).session;
  const { exercises } = withEntry(
    { ...session, status: "in-progress" } as never,
    0,
    { sets: [loadSet(12.5, 0)] },
  );
  return { ...session, workoutName: "Leg day", exercises, ...extra };
}

/** A write this window has not heard of yet: live reads stay stale. */
export function writeSessionUnseen(
  db: StorvaDatabase,
  record: Record<string, unknown>,
): Promise<void> {
  return putRawRecord(db.name, db.workoutSessions.name, record);
}

/** Every record of every store, to prove what a delete left alone. */
export async function snapshotStores(db: StorvaDatabase) {
  return {
    exercises: await db.exercises.toArray(),
    workouts: await db.workouts.toArray(),
    meta: await db.meta.toArray(),
    muscleGroups: await db.muscleGroups.toArray(),
    sessions: await db.workoutSessions.toArray(),
  };
}

export async function sessionKeys(db: StorvaDatabase): Promise<unknown[]> {
  return db.workoutSessions.toCollection().primaryKeys();
}
