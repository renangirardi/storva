import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { createExercise } from "./createExercise";
import { updateExercise } from "./updateExercise";

// Feature: unreadable-exercise-editing, the writes (scope items 5 and 6).
const databases = testDatabaseFactory("storva-update-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  const peito = await seededGroupId(db);
  const input = (name: string): ExerciseSaveInput => ({
    name,
    measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
    defaultRestSec: 90,
    muscleGroupIds: [peito],
  });
  return { db, peito, input };
}

describe("renaming beside an exercise whose name is not text", () => {
  it("saves and leaves the damaged record unchanged", async () => {
    const { db, input } = await setup();
    const squat = loadExercise("Squat");
    const damaged = { ...loadExercise("Bench press"), name: {} };
    await addRawExercises(db, squat, damaged);

    const result = await updateExercise(db, squat.id, input("Front squat"));

    expect(result.status).toBe("updated");
    expect((await db.exercises.get(squat.id))?.name).toBe("Front squat");
    expect(await db.exercises.get(damaged.id)).toEqual(damaged);
  });
});

describe("saving a record that can't be read", () => {
  it.each([
    ["a null measurement", { measurement: null }],
    ["a rest of -5", { defaultRestSec: -5 }],
    // Judged before the kind and the other names are.
    ["another kind with no duration", { measurement: { kind: "duration" } }],
  ])("writes nothing for %s", async (_damage, damage) => {
    const { db, input } = await setup();
    const bench = loadExercise("Bench press");
    const record = { ...bench, ...damage };
    await addRawExercises(db, record, loadExercise("Squat"));

    const result = await updateExercise(db, bench.id, input("Squat"));

    expect(result).toEqual({
      status: "unreadable",
      exercise: { key: bench.id, name: "Bench press" },
    });
    expect(await db.exercises.get(bench.id)).toEqual(record);
  });
});

describe("a name used twice after a repair", () => {
  it("asks either one for another name until one is renamed", async () => {
    const { db, input } = await setup();
    const old = loadExercise("Bench press");
    await addRawExercises(db, withNullMeasurement(old));
    const created = await createExercise(db, input("Bench press"));
    if (created.status !== "created") {
      throw new Error(`Not created: ${created.status}`);
    }
    await db.exercises.put(old);

    const taken = { status: "duplicate-name" };
    const id = created.exercise.id;
    expect(await updateExercise(db, old.id, input("Bench press"))).toEqual(
      taken,
    );
    expect(await updateExercise(db, id, input("Bench press"))).toEqual(taken);
    expect((await updateExercise(db, id, input("Incline press"))).status).toBe(
      "updated",
    );
    expect(
      (await updateExercise(db, old.id, input("Bench press"))).status,
    ).toBe("updated");
  });
});

describe("a readable exercise damaged only in its muscle group ids", () => {
  it("still reserves its name", async () => {
    const { db, input } = await setup();
    await addRawExercises(db, {
      ...loadExercise("Bench press"),
      muscleGroupIds: 5,
    });

    expect(await createExercise(db, input("BENCH PRESS"))).toEqual({
      status: "duplicate-name",
    });
    expect(await db.exercises.count()).toBe(1);
  });
});
