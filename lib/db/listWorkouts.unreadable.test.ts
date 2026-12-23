import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { findExerciseDeleteBlockers } from "./findExerciseDeleteBlockers";
import { listExercises } from "./listExercises";
import { listWorkouts, readWorkoutLibrary } from "./listWorkouts";

// Feature: unreadable-workout-list, scope 2 and 9. The log remembers keys for
// the whole file, so every test uses keys of its own.
const databases = testDatabaseFactory("storva-list-unreadable-workouts-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

const lines = () =>
  vi.mocked(console.warn).mock.calls.map((call) => String(call[0]));

const logged = () =>
  lines().map((line) => {
    const { message, context } = JSON.parse(line);
    return { message, context };
  });

const zeroSets = (name: unknown, benchId: string, squatId: string) =>
  ({
    ...storedWorkout("x", [benchId, squatId], { plannedSets: [0] }),
    name,
  }) as never;

describe("readers of the workout list (criterion 2 and scope 2)", () => {
  it("holds the readable ones only, A-Z, exactly as stored", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    const pull = storedWorkout("Pull", [bench.id]);
    const arms = {
      ...storedWorkout("Arms", [bench.id]),
      archivedAt: "garbage",
      extra: 1,
    };
    await db.workouts.bulkAdd([pull, arms, withoutItems("Legs")]);

    const listed = await listWorkouts(db);

    expect(listed).toEqual([await db.workouts.get(arms.id), pull]);
    expect(listed[0]).toMatchObject({ archivedAt: "garbage", extra: 1 });
  });

  it("rejects on a database error, reporting nothing as unreadable", async () => {
    const db = databases.open();
    await db.workouts.add(withoutItems("Push day"));
    const getAll = spyOnStore("workouts", "getAll", () => true);
    const cursor = spyOnStore("workouts", "openCursor", () => true);

    await expect(readWorkoutLibrary(db)).rejects.toThrow();

    expect(getAll.failures + cursor.failures).toBeGreaterThan(0);
    expect(lines()).toEqual([]);
  });
});

describe("the log of unreadable workouts (criterion 6)", () => {
  it("warns once over two reads and a blocked delete, with paths only", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    const squat = loadExercise("Squat");
    const record = zeroSets("Push day", bench.id, squat.id);
    await db.workouts.add(record);

    await readWorkoutLibrary(db);
    await readWorkoutLibrary(db);
    const blockers = await findExerciseDeleteBlockers(db, bench.id);

    expect(blockers.workoutNames).toEqual(["Push day (unreadable)"]);
    expect(logged()).toEqual([
      {
        message: "Workout can't be read",
        context: { issuePaths: ["items.0.plannedSets"] },
      },
    ]);
    expect(lines()[0]).not.toContain("Push day");
    expect(lines()[0]).not.toContain((record as { id: string }).id);
    expect(lines()[0]).not.toContain(bench.id);
  });

  it("warns once when the delete check reads the workout first", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    const squat = loadExercise("Squat");
    await db.workouts.add(zeroSets("Push day", bench.id, squat.id));

    await findExerciseDeleteBlockers(db, bench.id);
    await readWorkoutLibrary(db);

    expect(lines()).toHaveLength(1);
  });

  it("tells the number 7 from the text 7", async () => {
    const db = databases.open();
    await db.workouts.bulkAdd([withoutItems("A", 7), withoutItems("B", "7")]);

    await readWorkoutLibrary(db);
    await readWorkoutLibrary(db);

    expect(lines()).toHaveLength(2);
  });

  it("does not confuse a workout with an exercise of the same key", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await addRawExercises(db, withNullMeasurement(bench));
    await db.workouts.add(withoutItems("Push day", bench.id));

    await listExercises(db);
    await readWorkoutLibrary(db);

    expect(logged().map((entry) => entry.message)).toEqual([
      "Exercise can't be read",
      "Workout can't be read",
    ]);
  });

  it("logs nothing for a workout damaged only in archivedAt", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.workouts.add({
      ...storedWorkout("Push day", [bench.id]),
      archivedAt: "garbage",
    });

    await readWorkoutLibrary(db);
    await findExerciseDeleteBlockers(db, bench.id);

    expect(lines()).toEqual([]);
  });
});
