import { afterEach, describe, expect, it } from "vitest";
import {
  loadExercise,
  sessionRecord,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { deleteExercise } from "./deleteExercise";

const databases = testDatabaseFactory("storva-delete-exercise-test");

afterEach(() => databases.dispose());

async function seededWithBench() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  return { db, bench };
}

describe("deleteExercise", () => {
  it("deletes an exercise no workout or session uses (criterion 15)", async () => {
    const { db, bench } = await seededWithBench();

    const result = await deleteExercise(db, bench.id);

    expect(result).toEqual({ status: "deleted" });
    expect(await db.exercises.get(bench.id)).toBeUndefined();
  });

  it("deletes only the given exercise", async () => {
    const { db, bench } = await seededWithBench();
    const squat = loadExercise("Squat");
    await db.exercises.add(squat);

    await deleteExercise(db, bench.id);

    expect(await db.exercises.toArray()).toEqual([squat]);
  });

  it("is blocked by a workout that uses it and deletes nothing (criterion 16)", async () => {
    const { db, bench } = await seededWithBench();
    await db.workouts.add(workoutRecord("w1", "Push day", [bench.id]));

    const result = await deleteExercise(db, bench.id);

    expect(result).toEqual({
      status: "blocked",
      blockers: { workoutNames: ["Push day"], inProgressSession: false },
    });
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("is blocked by an in-progress session that uses it and deletes nothing (criterion 17)", async () => {
    const { db, bench } = await seededWithBench();
    await db.workoutSessions.add(
      sessionRecord("s1", "in-progress", [bench.id]),
    );

    const result = await deleteExercise(db, bench.id);

    expect(result).toEqual({
      status: "blocked",
      blockers: { workoutNames: [], inProgressSession: true },
    });
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("reports both blockers when a workout and the in-progress session use it", async () => {
    const { db, bench } = await seededWithBench();
    await db.workouts.add(workoutRecord("w1", "Push day", [bench.id]));
    await db.workoutSessions.add(
      sessionRecord("s1", "in-progress", [bench.id]),
    );

    const result = await deleteExercise(db, bench.id);

    expect(result).toEqual({
      status: "blocked",
      blockers: { workoutNames: ["Push day"], inProgressSession: true },
    });
  });

  it("is allowed when only finished sessions use it, and leaves those sessions unchanged (criterion 17)", async () => {
    const { db, bench } = await seededWithBench();
    await db.workoutSessions.bulkAdd([
      sessionRecord("s1", "finished", [bench.id]),
      sessionRecord("s2", "finished", ["squat", bench.id]),
    ]);
    const sessionsBefore = await db.workoutSessions.toArray();

    const result = await deleteExercise(db, bench.id);

    expect(result).toEqual({ status: "deleted" });
    expect(await db.exercises.get(bench.id)).toBeUndefined();
    expect(await db.workoutSessions.toArray()).toEqual(sessionsBefore);
  });

  it("reports not-found for an id that no longer exists", async () => {
    const { db } = await seededWithBench();

    expect(await deleteExercise(db, "deleted-elsewhere")).toEqual({
      status: "not-found",
    });
    expect(await db.exercises.count()).toBe(1);
  });

  it("rejects when the database cannot be read", async () => {
    const { db, bench } = await seededWithBench();
    db.close();

    await expect(deleteExercise(db, bench.id)).rejects.toThrow();
  });
});
