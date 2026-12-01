import { afterEach, describe, expect, it } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout, workoutSessionRecord } from "@/testing/workoutFixtures";
import { deleteExercise } from "./deleteExercise";
import { deleteWorkout } from "./deleteWorkout";

const databases = testDatabaseFactory("storva-delete-workout-test");

afterEach(() => databases.dispose());

async function seeded() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  const pushDay = storedWorkout("Push day", [bench.id]);
  await db.workouts.add(pushDay);
  return { db, bench, pushDay };
}

describe("deleteWorkout", () => {
  it("deletes a workout with no in-progress session (criterion 16)", async () => {
    const { db, pushDay } = await seeded();

    expect(await deleteWorkout(db, pushDay.id)).toEqual({ status: "deleted" });
    expect(await db.workouts.get(pushDay.id)).toBeUndefined();
  });

  it("leaves its exercises unchanged and deletable afterwards (criterion 16)", async () => {
    const { db, pushDay, bench } = await seeded();

    await deleteWorkout(db, pushDay.id);

    expect(await db.exercises.get(bench.id)).toEqual(bench);
    expect(await deleteExercise(db, bench.id)).toEqual({ status: "deleted" });
  });

  it("is blocked by an in-progress session of this workout (criterion 17)", async () => {
    const { db, pushDay } = await seeded();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", pushDay.id),
    );

    expect(await deleteWorkout(db, pushDay.id)).toEqual({
      status: "in-progress",
    });
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("is allowed with only finished sessions, leaving them unchanged (criterion 17)", async () => {
    const { db, pushDay } = await seeded();
    await db.workoutSessions.bulkAdd([
      workoutSessionRecord("s1", "finished", pushDay.id),
      workoutSessionRecord("s2", "finished", pushDay.id),
    ]);
    const sessionsBefore = await db.workoutSessions.toArray();

    expect(await deleteWorkout(db, pushDay.id)).toEqual({ status: "deleted" });
    expect(await db.workoutSessions.toArray()).toEqual(sessionsBefore);
  });

  it("is not blocked by an in-progress session of another workout (criterion 17)", async () => {
    const { db, pushDay } = await seeded();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", "another-workout"),
    );

    expect(await deleteWorkout(db, pushDay.id)).toEqual({ status: "deleted" });
  });

  it("reports not-found for an id that no longer exists", async () => {
    const { db } = await seeded();

    expect(await deleteWorkout(db, "deleted-elsewhere")).toEqual({
      status: "not-found",
    });
    expect(await db.workouts.count()).toBe(1);
  });

  it("deletes only the given workout", async () => {
    const { db, pushDay, bench } = await seeded();
    const legs = storedWorkout("Legs", [bench.id]);
    await db.workouts.add(legs);

    await deleteWorkout(db, pushDay.id);

    expect(await db.workouts.toArray()).toEqual([legs]);
  });

  it("rejects when the database cannot be read", async () => {
    const { db, pushDay } = await seeded();
    db.close();

    await expect(deleteWorkout(db, pushDay.id)).rejects.toThrow();
  });
});
