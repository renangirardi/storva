import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fixtureId,
  loadExercise,
  sessionRecord,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { deleteExercise, deleteUnreadableExercise } from "./deleteExercise";

const databases = testDatabaseFactory("storva-delete-exercise-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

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
    await db.workouts.add(workoutRecord(fixtureId(), "Push day", [bench.id]));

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
    await db.workouts.add(workoutRecord(fixtureId(), "Push day", [bench.id]));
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

async function seededUnreadable() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const record = withNullMeasurement(bench);
  await addRawExercises(db, record);
  return { db, bench, record };
}

describe("deleteUnreadableExercise (unreadable-exercise-list criteria 3 and 4)", () => {
  it("deletes that record only", async () => {
    const { db, bench } = await seededUnreadable();
    const squat = loadExercise("Squat");
    await db.exercises.add(squat);

    expect(await deleteUnreadableExercise(db, bench.id)).toEqual({
      status: "deleted",
    });
    expect(await db.exercises.toArray()).toEqual([squat]);
  });

  it.each([
    ["the number 5", 5, "5"],
    ["a date", new Date("2026-01-01T00:00:00.000Z"), "2026"],
    ["an array", ["a", 1], "a,1"],
  ])(
    "deletes by a key that is %s, as stored",
    async (_label, key, lookalike) => {
      const db = databases.open();
      const base = loadExercise("Bench press");
      const other = { ...base, id: lookalike };
      await addRawExercises(db, { ...base, id: key }, other);

      const result = await deleteUnreadableExercise(db, key);

      expect(result).toEqual({ status: "deleted" });
      expect(await db.exercises.toArray()).toEqual([other]);
    },
  );

  it("is blocked by an archived workout and keeps the record", async () => {
    const { db, bench, record } = await seededUnreadable();
    await db.workouts.add({
      ...storedWorkout("Old legs", [bench.id]),
      archivedAt: "2026-02-01T00:00:00.000Z",
    });

    expect(await deleteUnreadableExercise(db, bench.id)).toEqual({
      status: "blocked",
      blockers: { workoutNames: ["Old legs"], inProgressSession: false },
    });
    expect(await db.exercises.toArray()).toEqual([record]);
  });

  it("is blocked by the workout in progress and keeps the record", async () => {
    const { db, bench, record } = await seededUnreadable();
    await db.workoutSessions.add(
      sessionRecord("s1", "in-progress", [bench.id]),
    );

    expect(await deleteUnreadableExercise(db, bench.id)).toEqual({
      status: "blocked",
      blockers: { workoutNames: [], inProgressSession: true },
    });
    expect(await db.exercises.toArray()).toEqual([record]);
  });

  it("keeps a record that can be read by now, even if a workout uses it", async () => {
    const { db, bench } = await seededWithBench();
    await db.workouts.add(workoutRecord(fixtureId(), "Push day", [bench.id]));

    expect(await deleteUnreadableExercise(db, bench.id)).toEqual({
      status: "readable",
    });
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("reports not-found for a key that is gone", async () => {
    const { db } = await seededUnreadable();

    expect(await deleteUnreadableExercise(db, "gone")).toEqual({
      status: "not-found",
    });
    expect(await db.exercises.count()).toBe(1);
  });

  it("rejects and keeps the record when the delete fails", async () => {
    const { db, bench, record } = await seededUnreadable();
    const store = spyOnStore("exercises", "delete", () => true);

    await expect(deleteUnreadableExercise(db, bench.id)).rejects.toThrow();

    expect(store.failures).toBe(1);
    vi.restoreAllMocks();
    expect(await db.exercises.toArray()).toEqual([record]);
  });
});
