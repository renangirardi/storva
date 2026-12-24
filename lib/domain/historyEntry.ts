import {
  safeSessionDetails,
  type UnreadableSessionDetails,
} from "./classifyInProgressRecord";
import { recordKeyId } from "./recordKeyId";
import {
  finishedSessionSchema,
  SESSION_FINISHED,
  SESSION_IN_PROGRESS,
  type FinishedSession,
} from "./workoutSession";

/** One `workout_sessions` record as history shows it (Feature Brief scope 3, 6). */
export type HistoryEntry =
  | { readable: true; key: string; session: FinishedSession }
  | {
      readable: false;
      key: IDBValidKey;
      details: UnreadableSessionDetails;
      /** Schema paths such as `exercises.0.sets`; never stored values. */
      issuePaths: string[];
      /** Set when `status` is not `"finished"`: it may not have been. */
      unknownStatus?: true;
    };

/**
 * The history contract: every record is history unless its `status` is
 * `"in-progress"`, which belongs to Home and `/session`
 * (unreadable-session-records scope item 1).
 */
export function isHistoryRecord(record: object): boolean {
  return !("status" in record && record.status === SESSION_IN_PROGRESS);
}

/**
 * Tells which explanation and log message an unreadable history record gets.
 * Only `status` is read here.
 */
export function isFinishedRecord(record: object): boolean {
  return "status" in record && record.status === SESSION_FINISHED;
}

/**
 * Tells a readable finished record from one that fails the finished-session
 * schema (scope item 6). Never throws, whatever the record holds. Fields the
 * schema does not list (for example a later feature's) are dropped.
 */
export function classifyHistoryRecord(
  key: IDBValidKey,
  record: object,
): HistoryEntry {
  const parsed = finishedSessionSchema.safeParse(record);
  if (parsed.success) {
    // The table's key path is `id`, so the key is the parsed id.
    return { readable: true, key: parsed.data.id, session: parsed.data };
  }
  return {
    readable: false,
    key,
    details: safeSessionDetails(record),
    issuePaths: [
      ...new Set(
        parsed.error.issues.map((issue) => issue.path.map(String).join(".")),
      ),
    ],
    ...(!isFinishedRecord(record) && { unknownStatus: true }),
  };
}

function entryStartedAt(entry: HistoryEntry): number | undefined {
  const startedAt = entry.readable
    ? entry.session.startedAt
    : entry.details.startedAt;
  if (startedAt === undefined) {
    return undefined;
  }
  const time = Date.parse(startedAt);
  return Number.isNaN(time) ? undefined : time;
}

function entryId(entry: HistoryEntry): string {
  return typeof entry.key === "string" ? entry.key : recordKeyId(entry.key);
}

/**
 * The list order (scope items 3 and 6, Open question 7): newest first by
 * `startedAt`, ties by id ascending; entries without a usable `startedAt`
 * last, in the order given (the primary-key order they were read in).
 */
export function sortHistoryEntries(
  entries: readonly HistoryEntry[],
): HistoryEntry[] {
  const dated: { entry: HistoryEntry; time: number }[] = [];
  const undated: HistoryEntry[] = [];
  for (const entry of entries) {
    const time = entryStartedAt(entry);
    if (time === undefined) {
      undated.push(entry);
    } else {
      dated.push({ entry, time });
    }
  }
  dated.sort((a, b) => {
    if (a.time !== b.time) {
      return b.time - a.time;
    }
    const idA = entryId(a.entry);
    const idB = entryId(b.entry);
    if (idA === idB) {
      return 0;
    }
    return idA < idB ? -1 : 1;
  });
  return [...dated.map(({ entry }) => entry), ...undated];
}
