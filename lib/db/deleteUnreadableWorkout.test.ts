import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadExercise,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { deleteUnreadableWorkout } from "./deleteWorkout";
import { findExerciseDeleteBlockers } from "./findExerciseDeleteBlockers";
import { readWorkoutLibrary } from "./listWorkouts";

const databases = testDatabaseFactory("storva-delete-unreadable-workout-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("unreadable workouts in the database", () => {
  it.each([
    ["a number", 5],
    ["a date", new Date("2026-01-01T00:00:00.000Z")],
    ["an array", ["a", 1]],
  ])("blocks and deletes by %s as key, leaving others", async (_label, key) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    await db.workouts.bulkAdd([{ id: key } as never, { id: "5" } as never]);
    await db.workoutSessions.add({
      id: "s",
      status: "in-progress",
      workoutId: key,
    } as never);

    expect(await deleteUnreadableWorkout(db, key)).toEqual({
      status: "in-progress",
    });
    await db.workoutSessions.clear();

    expect(await deleteUnreadableWorkout(db, key)).toEqual({
      status: "deleted",
    });
    expect((await readWorkoutLibrary(db)).unreadable).toEqual([
      { key: "5", name: undefined },
    ]);
  });

  it("is not blocked by a session whose workoutId differs in type", async () => {
    const db = databases.open();
    await db.workouts.add({ id: 5 } as never);
    await db.workoutSessions.add({
      id: "s",
      status: "in-progress",
      workoutId: "5",
    } as never);

    expect(await deleteUnreadableWorkout(db, 5)).toEqual({
      status: "deleted",
    });
  });

  it("keeps a record that is readable by now, and reports a missing one", async () => {
    const db = databases.open();
    const id = "00000000-0000-4000-8000-000000000001";
    await db.workouts.add(workoutRecord(id, "Legs", [id]));

    expect(await deleteUnreadableWorkout(db, id)).toEqual({
      status: "readable",
    });
    expect(await deleteUnreadableWorkout(db, "gone")).toEqual({
      status: "not-found",
    });
    expect(await db.workouts.count()).toBe(1);
  });

  it("names damaged blockers and logs each once, apart from an exercise", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const bench = loadExercise("Bench press");
    const items = [{ exerciseId: bench.id }];
    await db.workouts.bulkAdd([
      { id: "log-1", name: "Push day", items } as never,
      { id: "log-2", name: {}, items } as never,
    ]);

    await readWorkoutLibrary(db);
    const blockers = await findExerciseDeleteBlockers(db, bench.id);
    await readWorkoutLibrary(db);

    expect(blockers).toEqual({
      workoutNames: ["Push day (unreadable)", "Unreadable workout"],
      inProgressSession: false,
      unreadableWorkoutCount: 2,
    });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Push day");
  });
});
