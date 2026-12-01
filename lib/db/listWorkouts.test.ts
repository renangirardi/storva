import { afterEach, describe, expect, it } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { listWorkouts } from "./listWorkouts";

const databases = testDatabaseFactory("storva-list-workouts-test");

afterEach(() => databases.dispose());

describe("listWorkouts", () => {
  it("lists every workout A-Z, ignoring case (criterion 3)", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.workouts.bulkAdd([
      storedWorkout("push day", [bench.id]),
      storedWorkout("Legs", [bench.id]),
      storedWorkout("Full body", [bench.id]),
    ]);

    expect((await listWorkouts(db)).map((w) => w.name)).toEqual([
      "Full body",
      "Legs",
      "push day",
    ]);
  });

  it("is empty with no workouts", async () => {
    expect(await listWorkouts(databases.open())).toEqual([]);
  });

  it("lists both of two imported workouts with the same name", async () => {
    const db = databases.open();
    await db.workouts.bulkAdd([
      storedWorkout("Legs", ["00000000-0000-4000-8000-00000000000a"]),
      storedWorkout("Legs", ["00000000-0000-4000-8000-00000000000b"]),
    ]);

    expect(await listWorkouts(db)).toHaveLength(2);
  });
});
