import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { checkWorkoutExercises } from "./checkWorkoutExercises";

const databases = testDatabaseFactory("storva-check-workout-exercises-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function seeded() {
  const db = databases.open();
  const squat = loadExercise("Squat");
  const bench = loadExercise("Bench press");
  const row = loadExercise("Row");
  await addRawExercises(
    db,
    squat,
    withNullMeasurement(bench),
    withNullMeasurement(row),
  );
  return { db, squat, bench, row };
}

describe("checkWorkoutExercises", () => {
  it("accepts readable exercises, also one damaged only in muscleGroupIds", async () => {
    const { db, squat } = await seeded();
    const curl = loadExercise("Curl");
    await addRawExercises(db, { ...curl, muscleGroupIds: "Peito" });

    expect(await checkWorkoutExercises(db, [squat.id, curl.id])).toBe(
      undefined,
    );
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("accepts an empty list", async () => {
    const { db } = await seeded();

    expect(await checkWorkoutExercises(db, [])).toBe(undefined);
  });

  it("names the unreadable ids in the given order, with none missing", async () => {
    const { db, squat, bench, row } = await seeded();

    expect(
      await checkWorkoutExercises(db, [row.id, squat.id, bench.id]),
    ).toEqual({
      status: "unreadable-exercises",
      unreadableIds: [row.id, bench.id],
      missingIds: [],
    });
  });

  it("reports missing and unreadable ids apart", async () => {
    const { db, bench } = await seeded();
    const gone = fixtureId();

    expect(await checkWorkoutExercises(db, [gone, bench.id])).toEqual({
      status: "unreadable-exercises",
      unreadableIds: [bench.id],
      missingIds: [gone],
    });
  });

  it("keeps the missing-only result for a deleted exercise", async () => {
    const { db, squat } = await seeded();
    const gone = fixtureId();

    expect(await checkWorkoutExercises(db, [squat.id, gone])).toEqual({
      status: "missing-exercises",
      exerciseIds: [gone],
    });
  });

  it("rejects on a database error instead of calling it unreadable", async () => {
    const { db, squat } = await seeded();
    const store = spyOnStore("exercises", "get", () => true);

    await expect(checkWorkoutExercises(db, [squat.id])).rejects.toThrow();
    expect(store.failures).toBeGreaterThan(0);
  });
});
