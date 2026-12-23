import { afterEach, describe, expect, it } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { getExercise } from "./getExercise";

const databases = testDatabaseFactory("storva-get-exercise-test");

afterEach(() => databases.dispose());

describe("getExercise", () => {
  it("returns the stored exercise for a known id", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);

    expect(await getExercise(db, bench.id)).toEqual({
      readable: true,
      exercise: bench,
    });
  });

  it("returns undefined for an unknown id", async () => {
    const db = databases.open();
    await db.exercises.add(loadExercise("Bench press"));

    expect(await getExercise(db, "no-such-id")).toBeUndefined();
  });

  it("returns undefined after the exercise was deleted", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    await db.exercises.delete(bench.id);

    expect(await getExercise(db, bench.id)).toBeUndefined();
  });
});
