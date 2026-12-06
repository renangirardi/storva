import type { UnreadableSessionDetails } from "./classifyInProgressRecord";
import { formatLoadKg } from "./formatLoadKg";
import { formatReps } from "./formatReps";
import { formatRestSeconds } from "./formatRestSeconds";
import { formatSeconds } from "./formatSeconds";
import { formatSessionDateTime } from "./formatSessionDate";
import type {
  FinishedSession,
  SessionExercise,
  SessionSet,
} from "./workoutSession";

/** Longest duration shown (Open question 20): 24 hours. */
export const MAX_SHOWN_DURATION_SEC = 86_400;

export const HISTORY_MESSAGES = {
  empty: "No finished workouts yet.",
  notFound: "This workout isn't in your history.",
  loadFailed: "Couldn't load your history. Reload storva to try again.",
  unreadable: "Unreadable workout",
  unreadableExplanation:
    "storva can't read this finished workout, so its sets can't be shown. Nothing has been deleted.",
  expiredNoDuration: "Finished automatically, so no duration.",
  noSetsDone: "No sets done.",
  deleteConfirmation:
    "Delete this workout from your history? Its sets will be lost and can't be recovered. Exercise defaults stay as they are.",
  deleteFailed: "Couldn't delete the workout. Try again.",
  deleted: "Deleted from history.",
} as const;

function plural(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

/**
 * Whole seconds from start to finish (scope item 4a), or `undefined` when no
 * duration may be shown: not finished with `Finish`, negative, or over 24 h.
 * Compared as instants, so a time-zone change in between does not distort it.
 */
export function historyDurationSec(
  session: Pick<FinishedSession, "startedAt" | "finishedAt" | "finishedBy">,
): number | undefined {
  if (session.finishedBy !== "finish") {
    return undefined;
  }
  const millis = Date.parse(session.finishedAt) - Date.parse(session.startedAt);
  const seconds = Math.floor(millis / 1000);
  if (!(seconds >= 0 && seconds <= MAX_SHOWN_DURATION_SEC)) {
    return undefined;
  }
  return seconds;
}

/** The detail's duration line: `Took 52:30`, the expiry note, or none. */
export function formatHistoryDurationLine(
  session: Pick<FinishedSession, "startedAt" | "finishedAt" | "finishedBy">,
): string | undefined {
  if (session.finishedBy === "expiry") {
    return HISTORY_MESSAGES.expiredNoDuration;
  }
  const seconds = historyDurationSec(session);
  return seconds === undefined ? undefined : `Took ${formatSeconds(seconds)}`;
}

function countDoneSets(sets: readonly SessionSet[]): number {
  return sets.filter((set) => set.done).length;
}

/** `3 exercises · 9 sets done`, plus ` · took 52:30` with a duration. */
export function formatHistoryListSummary(session: FinishedSession): string {
  const done = session.exercises.reduce(
    (total, entry) => total + countDoneSets(entry.sets),
    0,
  );
  const summary = `${plural(session.exercises.length, "exercise")} · ${plural(done, "set")} done`;
  const seconds = historyDurationSec(session);
  return seconds === undefined
    ? summary
    : `${summary} · took ${formatSeconds(seconds)}`;
}

/** `3 sets done · planned 3 · rest 90s` for one exercise entry. */
export function formatHistoryExerciseSummary(entry: SessionExercise): string {
  return `${plural(countDoneSets(entry.sets), "set")} done · planned ${entry.plannedSets} · ${formatRestSeconds(entry.restSec)}`;
}

/** `10 kg x 10 reps`, or a duration as `30:00` (also the session's set rows). */
export function formatSetValue(set: SessionSet): string {
  return set.kind === "load"
    ? `${formatLoadKg(set.loadKg)} x ${formatReps(set.reps)}`
    : formatSeconds(set.durationSec);
}

/** The done sets only, numbered by position among them (Open question 2). */
export function formatHistorySetLines(
  sets: readonly SessionSet[],
): { id: string; text: string }[] {
  return sets
    .filter((set) => set.done)
    .map((set, index) => ({
      id: set.id,
      text: `Set ${index + 1}: ${formatSetValue(set)}`,
    }));
}

/** `Push day, 30 Nov 2026, 18:05`: the list link's accessible name. */
export function historyEntryLinkName(session: FinishedSession): string {
  return `${session.workoutName}, ${formatSessionDateTime(new Date(session.startedAt))}`;
}

/** The safe details shown for an unreadable entry, in display order. */
export function unreadableHistoryDetails(
  details: UnreadableSessionDetails,
): string[] {
  return [
    ...(details.workoutName === undefined ? [] : [details.workoutName]),
    ...(details.startedAt === undefined
      ? []
      : [formatSessionDateTime(new Date(details.startedAt))]),
  ];
}

/** `Unreadable workout, Push day, 30 Nov 2026, 18:05` (scope item 6). */
export function unreadableHistoryLinkName(
  details: UnreadableSessionDetails,
): string {
  return [
    HISTORY_MESSAGES.unreadable,
    ...unreadableHistoryDetails(details),
  ].join(", ");
}

/** The detail page's link for a history entry's key. */
export function historyEntryPath(id: string): string {
  return `/history/entry?id=${encodeURIComponent(id)}`;
}
