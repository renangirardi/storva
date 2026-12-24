import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { addRawSessions, localTime } from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { deleteExercise } from "./deleteExercise";
import { deleteHistoryEntry } from "./deleteHistoryEntry";
import { deleteWorkout } from "./deleteWorkout";
import { expireWorkoutSession } from "./expireWorkoutSession";
import { getInProgressSessions } from "./getInProgressSessions";
import { startWorkoutSession } from "./startWorkoutSession";

// unreadable-session-records criterion 6 and scope item 8.
const databases = testDatabaseFactory("storva-unknown-status-elsewhere");
const LATER = localTime(2026, 11, 3, 9, 0);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

/** `Leg day` at `paused`, with its workout and both exercises stored. */
async function seedPausedLegDay() {
  const db = databases.open();
  const { bench, running, session } = historyPushDay();
  const workout = {
    ...storedWorkout("Leg day", [bench.id]),
    id: session.workoutId,
  };
  const record = { ...session, workoutName: "Leg day", status: "paused" };
  await db.exercises.bulkAdd([bench, running]);
  await db.workouts.add(workout);
  await addRawSessions(db, record);
  return { db, bench, running, workout, record };
}

describe("a record with an unknown status outside history", () => {
  it("is not a session in progress, readable or not", async () => {
    const { db } = await seedPausedLegDay();

    expect(await getInProgressSessions(db)).toMatchObject({
      readable: undefined,
      unreadable: [],
    });
  });

  it("does not block starting its workout", async () => {
    const { db, workout } = await seedPausedLegDay();

    const result = await startWorkoutSession(db, workout.id, LATER);

    expect(result.status).toBe("started");
  });

  it("does not block deleting its workout", async () => {
    const { db, workout } = await seedPausedLegDay();

    expect(await deleteWorkout(db, workout.id)).toEqual({ status: "deleted" });
  });

  it("does not block deleting an exercise only it uses", async () => {
    const { db, running } = await seedPausedLegDay();

    expect(await deleteExercise(db, running.id)).toEqual({
      status: "deleted",
    });
  });

  it("is neither finished nor deleted by the expiry check", async () => {
    const { db, record } = await seedPausedLegDay();

    const result = await expireWorkoutSession(db, LATER);

    expect(result).toEqual({ status: "not-expired" });
    expect(await db.workoutSessions.toArray()).toEqual([record]);
  });

  it("is deleted without touching the workout in progress beside it", async () => {
    const { db, workout, record } = await seedPausedLegDay();
    await startWorkoutSession(db, workout.id, LATER);
    const running = (await getInProgressSessions(db)).readable!;

    await deleteHistoryEntry(db, record.id);

    expect(await db.workoutSessions.toArray()).toEqual([running]);
  });
});
