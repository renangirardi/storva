import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Workout, WorkoutItem } from "@/lib/domain/workout";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { putRawRecord, readRawDatabase } from "@/testing/rawIndexedDb";
import { STARTED_AT } from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { startWorkoutSession } from "./startWorkoutSession";

// Feature: unreadable-workout-start, criteria 4 and 5.
const DATABASE_NAME = "storva-start-unreadable-workout-db-test";
const databases = testDatabaseFactory(DATABASE_NAME);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

type Damage = (workout: Workout) => Record<string, unknown>;

const firstItem =
  (change: Partial<WorkoutItem>): Damage =>
  ({ items }) => ({ items: [{ ...items[0], ...change }, items[1]] });

/** `Push day` of `Bench press` and `Squat`, then overwritten with `damage`. */
async function seeded(damage: Damage) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await db.exercises.bulkAdd([bench, squat]);
  const workout = storedWorkout("Push day", [bench.id, squat.id]);
  await db.workouts.add(workout);
  const record: Record<string, unknown> = { ...workout, ...damage(workout) };
  if (record.items === undefined) {
    delete record.items;
  }
  await putRawRecord(DATABASE_NAME, "workouts", record);
  const start = () => startWorkoutSession(db, workout.id, STARTED_AT);
  return { db, workout, bench, squat, start };
}

const warnings = () =>
  vi.mocked(console.warn).mock.calls.map(([line]) => String(line));

const DAMAGE: [string, Damage, string][] = [
  ["items is missing", () => ({ items: undefined }), "items"],
  [
    "both items use Squat",
    ({ items }) => ({
      items: items.map((item) => ({
        ...item,
        exerciseId: items[1].exerciseId,
      })),
    }),
    "items",
  ],
  [
    "the first plannedSets is 0",
    firstItem({ plannedSets: 0 }),
    "items.0.plannedSets",
  ],
  ['the first item id is "x"', firstItem({ id: "x" }), "items.0.id"],
  ['createdAt is "yesterday"', () => ({ createdAt: "yesterday" }), "createdAt"],
  ['updatedAt is "yesterday"', () => ({ updatedAt: "yesterday" }), "updatedAt"],
  ["name is 61 characters", () => ({ name: "a".repeat(61) }), "name"],
];

describe("startWorkoutSession with an unreadable workout (criterion 4)", () => {
  it.each(DAMAGE)(
    "refuses when %s, writing nothing and logging the path",
    async (_case, damage, path) => {
      const { start, workout } = await seeded(damage);
      const before = await readRawDatabase(DATABASE_NAME);

      expect(await start()).toEqual({ status: "unreadable-workout" });

      expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
      const lines = warnings();
      expect(lines.map((line) => JSON.parse(line))).toMatchObject([
        { level: "warn", message: "Workout can't be read" },
      ]);
      expect(JSON.parse(lines[0]).context).toEqual({ issuePaths: [path] });
      expect(lines[0]).not.toContain("Push day");
      expect(lines[0]).not.toContain(workout.id);
      expect(console.error).not.toHaveBeenCalled();
    },
  );

  it.each<[string, Damage]>([
    [
      'the only damage is archivedAt: "garbage"',
      () => ({ archivedAt: "garbage" }),
    ],
    [
      "two items have the same id",
      ({ items }) => ({
        items: items.map((item) => ({ ...item, id: items[0].id })),
      }),
    ],
  ])("starts when %s", async (_case, damage) => {
    const { db, start } = await seeded(damage);

    expect((await start()).status).toBe("started");
    expect(await db.workoutSessions.count()).toBe(1);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("refuses before reading an unreadable exercise, which is not logged", async () => {
    const { start, bench } = await seeded(() => ({ createdAt: "yesterday" }));
    await putRawRecord(DATABASE_NAME, "exercises", {
      ...bench,
      measurement: null,
    });

    expect(await start()).toEqual({ status: "unreadable-workout" });
    expect(warnings().map((line) => JSON.parse(line).message)).toEqual([
      "Workout can't be read",
    ]);
  });
});

describe("the log of refused starts (criterion 5)", () => {
  it("logs one warn over two refused starts of the same workout", async () => {
    const { start } = await seeded(() => ({ items: undefined }));

    await start();
    await start();

    expect(warnings()).toHaveLength(1);
    expect(console.error).not.toHaveBeenCalled();
  });
});
