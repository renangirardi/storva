import { recordKeyId } from "@/lib/domain/recordKeyId";
import { logEvent } from "@/lib/platform/logEvent";

// Module state on purpose: it lives exactly as long as one page load, and
// every reader (Home, /session, Start, the expiry check, history, the exercise
// list, the edit screen, the exercise save and name checks, the muscle group
// check, the workout save check, the finish, the workout list, the workout edit
// screen, save, archive and name checks, the exercise delete check, and every
// muscle group reader) shares it.
const loggedKeys = new Set<string>();

const MESSAGES = {
  "in-progress": "Workout in progress can't be read",
  finished: "Finished workout can't be read",
  "unknown-status": "Workout with an unknown status can't be read",
  exercise: "Exercise can't be read",
  workout: "Workout can't be read",
  "muscle-group": "Muscle group can't be read",
} as const;

/**
 * One `warn` per record per app run, with schema paths only (workout-session
 * scope item 9a; workout-history scope item 6 for finished records;
 * unreadable-session-records scope item 9 for an unknown status;
 * unreadable-exercise-at-finish scope item 6, unreadable-exercise-list scope
 * item 9 and unreadable-exercise-editing scope item 10 for exercises;
 * unreadable-workout-list scope item 9, unreadable-workout-start scope item 7
 * and unreadable-workout-editing scope item 9 for workouts, listed, edited or
 * refused; unreadable-muscle-group-records scope item 9 for muscle groups).
 */
export function logUnreadableRecord(
  key: IDBValidKey,
  issuePaths: readonly string[],
  recordType: keyof typeof MESSAGES = "in-progress",
): void {
  const keyId = `${recordType}:${recordKeyId(key)}`;
  if (loggedKeys.has(keyId)) {
    return;
  }
  loggedKeys.add(keyId);
  logEvent("warn", MESSAGES[recordType], { issuePaths });
}

/** The same for an unreadable history record, whatever its `status`. */
export function logUnreadableHistoryRecord(
  key: IDBValidKey,
  entry: { issuePaths: readonly string[]; unknownStatus?: true },
): void {
  const recordType = entry.unknownStatus ? "unknown-status" : "finished";
  logUnreadableRecord(key, entry.issuePaths, recordType);
}
