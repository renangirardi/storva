import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import {
  durationExercise,
  fixtureId,
  loadExercise,
  seededGroupId,
} from "./exerciseFixtures";
import { finishedSession, inProgressSession } from "./progressFixtures";
import { durationSet, loadSet, withEntry } from "./sessionFixtures";

/**
 * A set as `[loadKg, reps]`, or `[loadKg, reps, false]` when not done. A duration
 * entry reads `[seconds, 0]`.
 */
export type SetSpec = readonly [number, number, boolean?];

/** A finished session whose sets have exactly the given values. */
export function loadSession(
  startedAt: string,
  entries: readonly [Exercise, readonly SetSpec[]][],
  id?: string,
): FinishedSession {
  const base = finishedSession({
    startedAt,
    entries: entries.map(([exercise]) => [exercise, 1] as [Exercise, number]),
  });
  const exercises = base.exercises.map((entry, index) => ({
    ...entry,
    sets: entries[index][1].map(([first, reps, done = true]) =>
      entry.measurementKind === "load"
        ? loadSet(first, reps, done)
        : durationSet(first, done),
    ),
  }));
  return { ...base, exercises, ...(id && { id }) };
}

export interface LoadExample {
  bench: Exercise;
  pushUp: Exercise;
  squat: Exercise;
  lateral: Exercise;
  dips: Exercise;
  curl: Exercise;
  plank: Exercise;
  /** Deleted: in S2 and S4, never stored. */
  row: Exercise;
  /** S0 to S4 of the progress-load-increase Brief. */
  finished: FinishedSession[];
  /** G: in progress, never counted. */
  inProgressStartedAt: string;
}

type Exercises = Omit<LoadExample, "finished" | "inProgressStartedAt">;

async function exampleExercises(db: StorvaDatabase): Promise<Exercises> {
  const ids = async (...names: string[]) =>
    Promise.all(names.map((name) => seededGroupId(db, name)));
  const grouped = async (name: string, ...groups: string[]) =>
    loadExercise(name, { muscleGroupIds: await ids(...groups) });
  return {
    bench: await grouped("Bench press", "Peito", "Tríceps"),
    pushUp: await grouped("Push-up", "Peito"),
    squat: await grouped("Squat", "Quadríceps", "Glúteos"),
    lateral: await grouped("Lateral raise", "Ombros"),
    dips: await grouped("Dips", "Tríceps"),
    curl: await grouped("Curl", "Bíceps"),
    plank: durationExercise("Plank", {
      muscleGroupIds: await ids("Abdômen (Core)"),
    }),
    row: loadExercise("Row", { id: fixtureId() }),
  };
}

function exampleSessions(x: Exercises): FinishedSession[] {
  return [
    loadSession("2026-09-25T09:59:59.999Z", [[x.bench, [[30, 10]]]]),
    loadSession("2026-09-25T10:00:00.000Z", [
      [
        x.bench,
        [
          [40, 10],
          [42, 5],
          [42.5, 10, false],
        ],
      ],
      [x.squat, [[75, 1]]],
      [x.lateral, [[8, 20]]],
    ]),
    loadSession("2026-10-20T18:00:00.000Z", [
      [x.pushUp, [[10, 10]]],
      [x.dips, [[0, 10]]],
      [x.row, [[50, 10]]],
      [x.plank, [[60, 0]]],
    ]),
    loadSession("2026-11-15T18:00:00.000Z", [
      [x.bench, [[50, 4]]],
      [x.lateral, [[8, 30]]],
    ]),
    loadSession("2026-12-17T18:00:00.000Z", [
      [
        x.bench,
        [
          [46, 6],
          [42, 8],
        ],
      ],
      [x.pushUp, [[10, 12]]],
      [x.squat, [[60, 6]]],
      [x.dips, [[5, 10]]],
      [x.row, [[60, 10]]],
      [x.curl, [[12, 10]]],
      [x.plank, [[90, 0]]],
    ]),
  ];
}

/** The Brief's worked example (exercises and sessions S0-S4), from seeded group ids. */
export async function loadExample(db: StorvaDatabase): Promise<LoadExample> {
  const exercises = await exampleExercises(db);
  return {
    ...exercises,
    finished: exampleSessions(exercises),
    inProgressStartedAt: "2026-12-18T09:00:00.000Z",
  };
}

/** Stores the worked example, G (in progress, Bench press 100×5) included. */
export async function seedLoadExample(
  db: StorvaDatabase,
): Promise<LoadExample> {
  const example = await loadExample(db);
  await db.exercises.bulkAdd([
    example.bench,
    example.pushUp,
    example.squat,
    example.lateral,
    example.dips,
    example.curl,
    example.plank,
  ]);
  const inProgress = withEntry(
    inProgressSession({
      startedAt: example.inProgressStartedAt,
      entries: [[example.bench, 1]],
    }),
    0,
    { sets: [loadSet(100, 5)] },
  );
  await db.workoutSessions.bulkAdd([...example.finished, inProgress]);
  return example;
}
