import { afterEach, describe, expect, it } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { findMissingExerciseIds } from "./findMissingExerciseIds";

const databases = testDatabaseFactory("storva-missing-exercises-test");

afterEach(() => databases.dispose());

describe("findMissingExerciseIds", () => {
  it("lists the ids with no exercise record, in the given order", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);

    expect(await findMissingExerciseIds(db, ["x", bench.id, "y"])).toEqual([
      "x",
      "y",
    ]);
  });

  it("is empty when every exercise exists", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);

    expect(await findMissingExerciseIds(db, [bench.id])).toEqual([]);
  });

  it("is empty for no ids", async () => {
    expect(await findMissingExerciseIds(databases.open(), [])).toEqual([]);
  });
});
