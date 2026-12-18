import { formatExerciseCount } from "./formatExerciseCount";
import { exerciseMuscleGroups } from "./exerciseMuscleGroups";
import type { MuscleGroup } from "./muscleGroup";
import {
  compareGroupsByNameThenId,
  isStartedWithin,
  type TrainingFrequencyInput,
} from "./trainingFrequency";
import type { FinishedSession } from "./workoutSession";

// Rules of the progress-load-increase Feature Brief (scope item 1).

/** 12 weeks of 24 h: fixed milliseconds, like the frequency window. */
export const LOAD_WINDOW_MS = 84 * 24 * 60 * 60 * 1000;

export const LOAD_MESSAGES = {
  heading: "Load increase by muscle group",
  explanation:
    "Last 12 weeks: each load exercise's best done set in its first and latest workout, " +
    "with reps taken into account (estimated one-rep max), averaged per muscle group. " +
    "Exercises done once, or first done at 0 kg, are left out.",
  none:
    "No load increase to show yet. " +
    "A load exercise needs at least two workouts in the last 12 weeks.",
} as const;

export interface GroupLoadIncrease {
  group: MuscleGroup;
  /** Whole percent, rounded once, halves away from zero; never -0. */
  percent: number;
  /** Exercises compared, counted toward this group. */
  exerciseCount: number;
}

export interface LoadIncrease {
  groupsExist: boolean;
  /** Groups with at least one compared exercise: percent highest first, then name, id. */
  rows: GroupLoadIncrease[];
}

/** Exact fraction of BigInts; `den` is positive. */
interface Fraction {
  num: bigint;
  den: bigint;
}

interface SessionBest {
  startedAt: number;
  id: string;
  /** Estimated one-rep max × 120, an integer. */
  best: number;
}

/** Epley × 120: `4 × loadKg × (30 + reps)`, or `4 × loadKg × 30` for one rep. */
function scaledE1rm(loadKg: number, reps: number): number {
  return 4 * loadKg * (reps === 1 ? 30 : 30 + reps);
}

function bestInSession(session: FinishedSession): Map<string, number> {
  const bests = new Map<string, number>();
  for (const entry of session.exercises) {
    if (entry.measurementKind !== "load") {
      continue;
    }
    for (const set of entry.sets) {
      if (set.kind === "load" && set.done) {
        const value = scaledE1rm(set.loadKg, set.reps);
        bests.set(
          entry.exerciseId,
          Math.max(bests.get(entry.exerciseId) ?? 0, value),
        );
      }
    }
  }
  return bests;
}

function bestsByExercise(
  sessions: readonly FinishedSession[],
  now: number,
): Map<string, SessionBest[]> {
  const byExercise = new Map<string, SessionBest[]>();
  for (const session of sessions) {
    if (!isStartedWithin(session, now, LOAD_WINDOW_MS)) {
      continue;
    }
    const startedAt = Date.parse(session.startedAt);
    for (const [exerciseId, best] of bestInSession(session)) {
      const list = byExercise.get(exerciseId) ?? [];
      list.push({ startedAt, id: session.id, best });
      byExercise.set(exerciseId, list);
    }
  }
  return byExercise;
}

function compareSessions(a: SessionBest, b: SessionBest): number {
  if (a.startedAt !== b.startedAt) {
    return a.startedAt - b.startedAt;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** (latest − first) ÷ first, exact; null when it is left out. */
function exerciseChange(list: SessionBest[]): Fraction | null {
  if (list.length < 2) {
    return null;
  }
  const sorted = [...list].sort(compareSessions);
  const first = sorted[0].best;
  const latest = sorted[sorted.length - 1].best;
  if (first === 0) {
    return null;
  }
  return { num: BigInt(latest - first), den: BigInt(first) };
}

/** The mean of the fractions × 100, rounded once, halves away from zero. */
function averagePercent(changes: readonly Fraction[]): number {
  let num = 0n;
  let den = 1n;
  for (const change of changes) {
    num = num * change.den + change.num * den;
    den *= change.den;
  }
  num *= 100n;
  den *= BigInt(changes.length);
  const magnitude = num < 0n ? -num : num;
  const rounded = Number((2n * magnitude + den) / (2n * den));
  return num < 0n && rounded !== 0 ? -rounded : rounded;
}

function compareRows(a: GroupLoadIncrease, b: GroupLoadIncrease): number {
  if (a.percent !== b.percent) {
    return b.percent - a.percent;
  }
  return compareGroupsByNameThenId(a.group, b.group);
}

/** The change in estimated one-rep max per muscle group over the last 12 weeks. */
export function computeLoadIncrease({
  now,
  sessions,
  exercises,
  groups,
}: TrainingFrequencyInput): LoadIncrease {
  const groupIdsByExercise = new Map<string, string[]>();
  for (const exercise of exercises) {
    groupIdsByExercise.set(
      exercise.id,
      exerciseMuscleGroups(exercise, groups).map(({ id }) => id),
    );
  }
  const changesByGroup = new Map<string, Fraction[]>();
  for (const [exerciseId, list] of bestsByExercise(sessions, now)) {
    const change = exerciseChange(list);
    if (!change) {
      continue;
    }
    for (const groupId of groupIdsByExercise.get(exerciseId) ?? []) {
      changesByGroup.set(groupId, [
        ...(changesByGroup.get(groupId) ?? []),
        change,
      ]);
    }
  }
  const rows: GroupLoadIncrease[] = [];
  for (const group of groups) {
    const changes = changesByGroup.get(group.id);
    if (changes) {
      rows.push({
        group,
        percent: averagePercent(changes),
        exerciseCount: changes.length,
      });
    }
  }
  return { groupsExist: groups.length > 0, rows: rows.sort(compareRows) };
}

/** `+15%`, `0%`, `-10%` (ASCII hyphen-minus). */
export function formatPercent(percent: number): string {
  return percent > 0 ? `+${percent}%` : `${percent}%`;
}

export function formatLoadIncrease(
  percent: number,
  exerciseCount: number,
): string {
  return `${formatPercent(percent)} in the last 12 weeks · ${formatExerciseCount(exerciseCount)}`;
}
