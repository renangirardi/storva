import type { Exercise } from "@/lib/domain/exercise";
import type {
  FinishedBy,
  FinishedSession,
  InProgressSession,
  SessionSet,
} from "@/lib/domain/workoutSession";
import { loadExercise, durationExercise } from "./exerciseFixtures";
import {
  durationSet,
  loadSet,
  localTime,
  sessionOf,
  STARTED_AT,
  withEntry,
} from "./sessionFixtures";
import { storedWorkout } from "./workoutFixtures";

export interface FinishedOptions {
  startedAt?: Date;
  finishedAt?: Date;
  /** `null` writes no `finishedBy`, as before workout-history. */
  finishedBy?: FinishedBy | null;
}

/** `session` finished as the finish paths store it (workout-history scope 1). */
export function finishedFrom(
  session: InProgressSession,
  {
    finishedAt = localTime(2026, 10, 30, 18, 57),
    finishedBy = "finish",
  }: Omit<FinishedOptions, "startedAt"> = {},
): FinishedSession {
  return {
    ...session,
    status: "finished",
    finishedAt: finishedAt.toISOString(),
    ...(finishedBy !== null && { finishedBy }),
  };
}

export interface HistoryPushDay {
  bench: Exercise;
  running: Exercise;
  session: FinishedSession;
}

/**
 * The workout-history Brief's criterion 10 session: `Push day` with
 * `Bench press` (planned 3, rest 90; 12.5 x 8 done, 12.5 x 6 not done,
 * 15 x 1 done) and `Running` (planned 1, rest 60; one 30:00 set done).
 */
export function historyPushDay(options: FinishedOptions = {}): HistoryPushDay {
  const bench = loadExercise("Bench press", {
    loadKg: 12.5,
    reps: 8,
    restSec: 90,
  });
  const running = durationExercise("Running", {
    durationSec: 1800,
    restSec: 60,
  });
  const workout = storedWorkout("Push day", [bench.id, running.id], {
    plannedSets: [3, 1],
  });
  let session = sessionOf(
    workout,
    [bench, running],
    options.startedAt ?? STARTED_AT,
  );
  const benchSets: SessionSet[] = [
    loadSet(12.5, 8),
    loadSet(12.5, 6, false),
    loadSet(15, 1),
  ];
  session = withEntry(session, 0, { sets: benchSets });
  session = withEntry(session, 1, { sets: [durationSet(1800)] });
  return { bench, running, session: finishedFrom(session, options) };
}
