import { afterEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import {
  STARTED_AT,
  addRawSessions,
  loadSet,
  seedPushDaySession,
  sessionOf,
  withEntry,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { deleteHistoryEntry } from "./deleteHistoryEntry";
import { finishWorkoutSession } from "./finishWorkoutSession";

const databases = testDatabaseFactory("storva-delete-history-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("deleteHistoryEntry (workout-history scope item 9)", () => {
  it("deletes that record only and touches no exercise, workout or meta (criteria 31, 32)", async () => {
    const db = databases.open();
    const { bench, running } = historyPushDay();
    const workout = storedWorkout("Push day", [bench.id, running.id]);
    await db.exercises.bulkAdd([bench, running]);
    await db.workouts.add(workout);
    await db.meta.put({ key: "note", value: 1 });
    const target = historyPushDay().session;
    const other = historyPushDay().session;
    await db.workoutSessions.bulkAdd([target, other]);
    const before = {
      exercises: await db.exercises.toArray(),
      workouts: await db.workouts.toArray(),
      meta: await db.meta.toArray(),
    };

    expect(await deleteHistoryEntry(db, target.id)).toEqual({
      status: "deleted",
    });

    expect(await db.workoutSessions.toArray()).toEqual([other]);
    expect({
      exercises: await db.exercises.toArray(),
      workouts: await db.workouts.toArray(),
      meta: await db.meta.toArray(),
    }).toEqual(before);
  });

  it("runs in one transaction on workout_sessions only", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);
    const transaction = vi.spyOn(db, "transaction");

    await deleteHistoryEntry(db, session.id);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(transaction.mock.calls[0].slice(0, 2)).toEqual([
      "rw",
      db.workoutSessions,
    ]);
  });

  it("deletes an unreadable finished record with a string key (criterion 36)", async () => {
    const db = databases.open();
    await addRawSessions(db, { id: "broken", status: "finished" });

    expect(await deleteHistoryEntry(db, "broken")).toEqual({
      status: "deleted",
    });
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("reports not-found for a record already gone (criterion 34)", async () => {
    expect(await deleteHistoryEntry(databases.open(), "gone")).toEqual({
      status: "not-found",
    });
  });

  it("leaves an in-progress record alone", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);

    expect(await deleteHistoryEntry(db, session.id)).toEqual({
      status: "not-found",
    });
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
  });

  it("deletes once when called twice at the same time", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);

    const results = await Promise.all([
      deleteHistoryEntry(db, session.id),
      deleteHistoryEntry(db, session.id),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      "deleted",
      "not-found",
    ]);
  });
});

describe("deleteHistoryEntry keeps what the finish wrote (workout-history criterion 32)", () => {
  it("leaves Bench press at 12.5 kg x 8 after deleting the finish that raised it from 10 kg x 8 (criterion 32)", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press", { loadKg: 10, reps: 8 });
    const workout = storedWorkout("Push day", [bench.id]);
    await db.exercises.add(bench);
    await db.workouts.add(workout);
    await db.meta.put({ key: "note", value: 1 });
    const session = withEntry(sessionOf(workout, [bench]), 0, {
      sets: [loadSet(12.5, 8)],
    });
    await db.workoutSessions.add(session);
    const finishedAt = new Date(STARTED_AT.getTime() + 30 * 60_000);
    expect(
      (await finishWorkoutSession(db, session.id, finishedAt)).status,
    ).toBe("finished");
    const before = {
      exercises: await db.exercises.toArray(),
      workouts: await db.workouts.toArray(),
      meta: await db.meta.toArray(),
    };
    expect(before.exercises[0].measurement).toEqual({
      kind: "load",
      defaultLoadKg: 12.5,
      defaultReps: 8,
    });

    expect(await deleteHistoryEntry(db, session.id)).toEqual({
      status: "deleted",
    });

    expect({
      exercises: await db.exercises.toArray(),
      workouts: await db.workouts.toArray(),
      meta: await db.meta.toArray(),
    }).toEqual(before);
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("deletes a record whose exercise and workout no longer exist (edge case)", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);

    expect(await deleteHistoryEntry(db, session.id)).toEqual({
      status: "deleted",
    });
    expect(await db.exercises.count()).toBe(0);
    expect(await db.workouts.count()).toBe(0);
  });
});
