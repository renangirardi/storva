import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { addRawExercises } from "@/testing/unreadableExerciseFixtures";
import { findMuscleGroupExerciseNames } from "./findMuscleGroupExerciseNames";
import { getExercise } from "./getExercise";
import { listExercises } from "./listExercises";
import { updateExercise } from "./updateExercise";

// Feature: unreadable-exercise-editing, scope item 10: one `warn` per record,
// whichever reader meets it first. Each test uses its own ids, because the
// once-per-run memory outlives a test.
const databases = testDatabaseFactory("storva-get-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function damagedBench() {
  const db = databases.open();
  const triceps = await seededGroupId(db, "Tríceps");
  const bench = loadExercise("Bench press", { muscleGroupIds: [triceps] });
  await addRawExercises(db, { ...bench, measurement: null });
  const input = {
    name: "Bench press",
    measurement: bench.measurement,
    defaultRestSec: 90,
    muscleGroupIds: [triceps],
  };
  return { db, bench, triceps, input };
}

function expectOneWarnWithoutValues(id: string) {
  expect(console.warn).toHaveBeenCalledTimes(1);
  const line = String(vi.mocked(console.warn).mock.calls[0][0]);
  expect(JSON.parse(line)).toMatchObject({
    message: "Exercise can't be read",
    context: { issuePaths: ["measurement"] },
  });
  expect(line).not.toContain("Bench");
  expect(line).not.toContain(id);
}

describe("the once-per-run log of an unreadable exercise", () => {
  it("is written by the save", async () => {
    const { db, bench, input } = await damagedBench();

    await updateExercise(db, bench.id, input);

    expectOneWarnWithoutValues(bench.id);
  });

  it("is written by the muscle group check", async () => {
    const { db, bench, triceps } = await damagedBench();

    await findMuscleGroupExerciseNames(db, triceps);

    expectOneWarnWithoutValues(bench.id);
  });

  it("is written once across every reader", async () => {
    const { db, bench, triceps, input } = await damagedBench();

    await getExercise(db, bench.id);
    await updateExercise(db, bench.id, input);
    await findMuscleGroupExerciseNames(db, triceps);
    await listExercises(db);

    expectOneWarnWithoutValues(bench.id);
  });

  it("is not written by the muscle group check for an exercise it does not name", async () => {
    const { db } = await damagedBench();

    await findMuscleGroupExerciseNames(db, await seededGroupId(db, "Peito"));

    expect(console.warn).not.toHaveBeenCalled();
  });
});
