import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { workoutSessionRecord } from "@/testing/workoutFixtures";
import { isWorkoutInProgress } from "./isWorkoutInProgress";

const databases = testDatabaseFactory("storva-workout-in-progress-test");

afterEach(() => databases.dispose());

describe("isWorkoutInProgress", () => {
  it("is true with an in-progress session of this workout", async () => {
    const db = databases.open();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", "w1"),
    );

    expect(await isWorkoutInProgress(db, "w1")).toBe(true);
  });

  it("is false with only a finished session of this workout", async () => {
    const db = databases.open();
    await db.workoutSessions.add(workoutSessionRecord("s1", "finished", "w1"));

    expect(await isWorkoutInProgress(db, "w1")).toBe(false);
  });

  it("is false with an in-progress session of another workout", async () => {
    const db = databases.open();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", "w2"),
    );

    expect(await isWorkoutInProgress(db, "w1")).toBe(false);
  });

  it("is false with no sessions", async () => {
    expect(await isWorkoutInProgress(databases.open(), "w1")).toBe(false);
  });
});
