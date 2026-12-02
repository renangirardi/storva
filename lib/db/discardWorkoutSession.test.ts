import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import { discardWorkoutSession } from "./discardWorkoutSession";

const databases = testDatabaseFactory("storva-discard-session-test");

afterEach(() => databases.dispose());

describe("discardWorkoutSession (criterion 10)", () => {
  it("deletes the session and leaves every exercise and the workout unchanged", async () => {
    const db = databases.open();
    const { bench, running, workout, session } = await seedPushDaySession(db);

    expect(await discardWorkoutSession(db, session.id)).toEqual({
      status: "discarded",
    });
    expect(await db.workoutSessions.count()).toBe(0);
    expect(await db.exercises.toArray()).toEqual([bench, running]);
    expect(await db.workouts.toArray()).toEqual([workout]);
  });

  it("never deletes a finished session (history)", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    await db.workoutSessions.update(session.id, {
      status: "finished",
      finishedAt: "2026-11-30T21:00:00.000Z",
    });

    expect(await discardWorkoutSession(db, session.id)).toEqual({
      status: "not-in-progress",
    });
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("reports a session already gone, for a double tap or another window", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);

    const results = await Promise.all([
      discardWorkoutSession(db, session.id),
      discardWorkoutSession(db, session.id),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      "discarded",
      "not-in-progress",
    ]);
  });
});
