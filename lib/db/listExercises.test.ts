import { afterEach, describe, expect, it } from "vitest";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { listExercises } from "./listExercises";

const databases = testDatabaseFactory("storva-list-exercises-test");

afterEach(() => databases.dispose());

describe("listExercises", () => {
  it("returns an empty list when there are no exercises", async () => {
    expect(await listExercises(databases.open())).toEqual([]);
  });

  it("returns every exercise sorted A-Z ignoring case (criterion 3)", async () => {
    const db = databases.open();
    await db.exercises.bulkAdd([
      loadExercise("Squat"),
      durationExercise("Running"),
      loadExercise("bench press"),
    ]);

    const names = (await listExercises(db)).map((exercise) => exercise.name);

    expect(names).toEqual(["bench press", "Running", "Squat"]);
  });

  it("returns the full stored records", async () => {
    const db = databases.open();
    const running = durationExercise("Running");
    await db.exercises.add(running);

    expect(await listExercises(db)).toEqual([running]);
  });
});
