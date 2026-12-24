import { compareNames } from "./compareNames";
import { exerciseMuscleGroups } from "./exerciseMuscleGroups";
import type { MuscleGroup } from "./muscleGroup";
import type { FinishedSession } from "./workoutSession";

// Rules of the progress-dashboard Feature Brief (scope item 1), reused by
// `progress-load-increase`.

/** 28 days of 24 h: fixed milliseconds, so time zones never move the window. */
export const FREQUENCY_WINDOW_MS = 28 * 24 * 60 * 60 * 1000;
const WINDOW_WEEKS = 4;

export const PROGRESS_MESSAGES = {
  loadFailed: "Couldn't load your progress. Reload storva to try again.",
  noFinished: "No finished workouts yet.",
  noneTrained: "No muscle groups trained in the last 4 weeks.",
  noGroups: "No muscle groups yet.",
} as const;

/** An exercise as stored: only `id` and `muscleGroupIds` are read. */
export interface StoredExerciseLinks {
  id: string;
  muscleGroupIds?: unknown;
}

export interface GroupFrequency {
  group: MuscleGroup;
  count: number;
}

export interface TrainingFrequency {
  overall: number;
  groupsExist: boolean;
  /** Groups above 0 only: count highest first, then name A-Z, then id. */
  rows: GroupFrequency[];
  /** Distinct exercises done in the window that count toward no group. */
  notCounted: number;
}

export interface TrainingFrequencyInput {
  now: number;
  sessions: readonly FinishedSession[];
  exercises: readonly StoredExerciseLinks[];
  groups: readonly MuscleGroup[];
}

/** Dated by `startedAt`, both edges inclusive: `now − windowMs ≤ startedAt ≤ now`. */
export function isStartedWithin(
  session: FinishedSession,
  now: number,
  windowMs: number,
): boolean {
  const startedAt = Date.parse(session.startedAt);
  return startedAt >= now - windowMs && startedAt <= now;
}

function doneExerciseIds(session: FinishedSession): Set<string> {
  const ids = new Set<string>();
  for (const entry of session.exercises) {
    if (entry.sets.some((set) => set.done)) {
      ids.add(entry.exerciseId);
    }
  }
  return ids;
}

/** Name A-Z, then `id`: the tie-break of both progress sections. */
export function compareGroupsByNameThenId(
  a: MuscleGroup,
  b: MuscleGroup,
): number {
  const byName = compareNames(a.name, b.name);
  if (byName !== 0) {
    return byName;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function compareRows(a: GroupFrequency, b: GroupFrequency): number {
  if (a.count !== b.count) {
    return b.count - a.count;
  }
  return compareGroupsByNameThenId(a.group, b.group);
}

/** The workouts of the last 4 weeks, overall and per muscle group. */
export function computeTrainingFrequency({
  now,
  sessions,
  exercises,
  groups,
}: TrainingFrequencyInput): TrainingFrequency {
  const groupIdsByExercise = new Map<string, string[]>();
  for (const exercise of exercises) {
    groupIdsByExercise.set(
      exercise.id,
      exerciseMuscleGroups(exercise, groups).map(({ id }) => id),
    );
  }
  const counts = new Map<string, number>();
  const notCounted = new Set<string>();
  let overall = 0;
  for (const session of sessions) {
    if (!isStartedWithin(session, now, FREQUENCY_WINDOW_MS)) {
      continue;
    }
    overall += 1;
    const trained = new Set<string>();
    for (const exerciseId of doneExerciseIds(session)) {
      const groupIds = groupIdsByExercise.get(exerciseId) ?? [];
      if (groupIds.length === 0) {
        notCounted.add(exerciseId);
      }
      groupIds.forEach((id) => trained.add(id));
    }
    trained.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  }
  const rows = groups
    .map((group) => ({ group, count: counts.get(group.id) ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort(compareRows);
  return {
    overall,
    groupsExist: groups.length > 0,
    rows,
    notCounted: notCounted.size,
  };
}

/** Count ÷ 4 with one decimal, halves up, in integers (no binary rounding). */
export function formatWeeklyAverage(count: number): string {
  const tenths = Math.floor((count * 10 + WINDOW_WEEKS / 2) / WINDOW_WEEKS);
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

export function formatFrequency(count: number): string {
  return `${count} in the last ${WINDOW_WEEKS} weeks · ${formatWeeklyAverage(count)} per week`;
}

export function notCountedMessage(count: number): string {
  return `Exercises not counted toward any muscle group: ${count} (no muscle groups, or deleted).`;
}

export function unreadableGroupsMessage(count: number): string {
  return `Unreadable muscle groups left out: ${count}.`;
}

export function unreadableMessage(count: number): string {
  return `Unreadable workout records skipped: ${count}.`;
}
