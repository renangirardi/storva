import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import type {
  FinishedBy,
  FinishedSession,
  InProgressSession,
} from "@/lib/domain/workoutSession";
import {
  durationExercise,
  fixtureId,
  loadExercise,
  seededGroupId,
} from "./exerciseFixtures";
import { durationSet, loadSet, sessionOf, withEntry } from "./sessionFixtures";
import { storedWorkout } from "./workoutFixtures";

/** The progress-dashboard Brief's fixture clock. */
export const PROGRESS_NOW = Date.parse("2026-12-18T10:00:00.000Z");

export interface SessionSpec {
  startedAt: string;
  /** Each exercise with how many of its sets are done (one extra is not). */
  entries: readonly [Exercise, number][];
  finishedAt?: string;
  finishedBy?: FinishedBy;
}

function buildInProgress({ startedAt, entries }: SessionSpec) {
  const workout = storedWorkout(
    "Day",
    entries.map(([exercise]) => exercise.id),
  );
  let session = sessionOf(
    workout,
    entries.map(([exercise]) => exercise),
    new Date(startedAt),
  );
  entries.forEach(([exercise, doneCount], index) => {
    const make = (done: boolean) =>
      exercise.measurement.kind === "load"
        ? loadSet(10, 5, done)
        : durationSet(60, done);
    const sets = Array.from({ length: doneCount }, () => make(true));
    session = withEntry(session, index, { sets: [...sets, make(false)] });
  });
  return session;
}

/** A finished session with the given done sets, started at `startedAt`. */
export function finishedSession(spec: SessionSpec): FinishedSession {
  return {
    ...buildInProgress(spec),
    status: "finished",
    finishedAt: spec.finishedAt ?? spec.startedAt,
    finishedBy: spec.finishedBy ?? "finish",
  };
}

export function inProgressSession(spec: SessionSpec): InProgressSession {
  return buildInProgress(spec);
}

export interface WorkedExample {
  bench: Exercise;
  pushUp: Exercise;
  squat: Exercise;
  plank: Exercise;
  /** Deleted: in session C, never stored. */
  row: Exercise;
  /** A to F, in order: A-E count, F is outside the window. */
  finished: FinishedSession[];
  inProgress: InProgressSession;
  unreadable: Record<string, unknown>;
}

type Exercises = Record<
  "bench" | "pushUp" | "squat" | "plank" | "row",
  Exercise
>;

/** Sessions A to F of the worked example. */
function workedSessions({
  bench,
  pushUp,
  squat,
  plank,
  row,
}: Exercises): FinishedSession[] {
  return [
    finishedSession({
      startedAt: "2026-12-17T18:00:00.000Z",
      entries: [
        [bench, 3],
        [plank, 1],
      ],
    }),
    finishedSession({
      startedAt: "2026-12-10T18:00:00.000Z",
      entries: [
        [bench, 0],
        [squat, 1],
      ],
    }),
    finishedSession({
      startedAt: "2026-12-03T18:00:00.000Z",
      entries: [
        [bench, 1],
        [pushUp, 1],
        [row, 1],
      ],
    }),
    finishedSession({
      startedAt: "2026-11-26T18:00:00.000Z",
      finishedAt: "2026-11-28T08:00:00.000Z",
      finishedBy: "expiry",
      entries: [[bench, 1]],
    }),
    finishedSession({
      startedAt: "2026-11-20T10:00:00.000Z",
      entries: [[squat, 1]],
    }),
    finishedSession({
      startedAt: "2026-11-20T09:59:59.999Z",
      entries: [[bench, 1]],
    }),
  ];
}

/** The Brief's worked example, built from the seeded group ids of `db`. */
export async function workedExample(
  db: StorvaDatabase,
): Promise<WorkedExample> {
  const id = (name: string) => seededGroupId(db, name);
  const bench = loadExercise("Bench press", {
    muscleGroupIds: [await id("Peito"), await id("Tríceps")],
  });
  const pushUp = loadExercise("Push-up", {
    muscleGroupIds: [await id("Peito")],
  });
  const squat = loadExercise("Squat", {
    muscleGroupIds: [await id("Quadríceps"), await id("Glúteos"), fixtureId()],
  });
  const plank = durationExercise("Plank");
  const row = loadExercise("Row", { muscleGroupIds: [await id("Costas")] });
  const finished = workedSessions({ bench, pushUp, squat, plank, row });
  const inProgress = inProgressSession({
    startedAt: "2026-12-18T09:00:00.000Z",
    entries: [[squat, 1]],
  });
  return {
    bench,
    pushUp,
    squat,
    plank,
    row,
    finished,
    inProgress,
    unreadable: { id: fixtureId(), status: "finished" },
  };
}

/** Stores the worked example (exercises, A-G and the unreadable H). */
export async function seedWorkedExample(
  db: StorvaDatabase,
): Promise<WorkedExample> {
  const example = await workedExample(db);
  await db.exercises.bulkAdd([
    example.bench,
    example.pushUp,
    example.squat,
    example.plank,
  ]);
  await db.workoutSessions.bulkAdd([...example.finished, example.inProgress]);
  await db.table(db.workoutSessions.name).add(example.unreadable);
  return example;
}
