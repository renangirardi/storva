import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { getWorkout } from "./getWorkout";

const databases = testDatabaseFactory("storva-get-workout-test");

afterEach(() => databases.dispose());

describe("getWorkout", () => {
  it("reads one workout by id", async () => {
    const db = databases.open();
    const legs = storedWorkout("Legs", [
      "00000000-0000-4000-8000-00000000000a",
    ]);
    await db.workouts.add(legs);

    expect(await getWorkout(db, legs.id)).toEqual({
      readable: true,
      workout: legs,
    });
  });

  it("is undefined for an unknown id", async () => {
    expect(await getWorkout(databases.open(), "unknown")).toBeUndefined();
  });
});
