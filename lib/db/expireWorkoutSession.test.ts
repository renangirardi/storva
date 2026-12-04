import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  seedPushDaySession,
  STARTED_AT,
  withEntry,
} from "@/testing/sessionFixtures";
import { expireWorkoutSession } from "./expireWorkoutSession";
import { getSessionExpiryNotice } from "./getSessionExpiryNotice";
import { StorvaDatabase } from "./storvaDatabase";

const DATABASE_NAME = "storva-expire-session-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function seededWithDoneSet() {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = withEntry(seeded.session, 0, {
    sets: [loadSet(10, 10), loadSet(12, 8)],
    restSec: 120,
  });
  await db.workoutSessions.put(session);
  return { db, ...seeded, session };
}

describe("expireWorkoutSession", () => {
  it("does nothing on the same local day", async () => {
    const { db, session } = await seededWithDoneSet();

    expect(await expireWorkoutSession(db, SAME_DAY)).toEqual({
      status: "not-expired",
    });
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
    expect(await getSessionExpiryNotice(db)).toBeUndefined();
  });

  it("does nothing when no session is in progress", async () => {
    const db = databases.open();

    expect(await expireWorkoutSession(db, NEXT_DAY)).toEqual({
      status: "not-expired",
    });
    expect(await db.meta.count()).toBe(0);
  });

  it("does nothing when the clock was set back to an earlier date", async () => {
    const { db, session } = await seededWithDoneSet();

    await expireWorkoutSession(db, new Date(2026, 10, 29, 12, 0));

    expect((await db.workoutSessions.get(session.id))?.status).toBe(
      "in-progress",
    );
  });

  it("finishes a session with a done set through the normal finish path (criterion 19b)", async () => {
    const { db, bench, running, session } = await seededWithDoneSet();

    const result = await expireWorkoutSession(db, NEXT_DAY);

    const notice = {
      outcome: "finished",
      workoutName: "Push day",
      startedAt: STARTED_AT.toISOString(),
    };
    expect(result).toEqual({ status: "expired", notice });
    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedAt: NEXT_DAY.toISOString(),
      exercises: session.exercises,
    });
    expect(await db.exercises.get(bench.id)).toMatchObject({
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 120,
    });
    expect(await db.exercises.get(running.id)).toEqual(running);
    expect(await getSessionExpiryNotice(db)).toEqual(notice);
  });

  it("deletes a session with no done set and changes no exercise (criterion 19c)", async () => {
    const db = databases.open();
    const { bench, running, session } = await seedPushDaySession(db);

    const result = await expireWorkoutSession(db, NEXT_DAY);

    expect(result).toEqual({
      status: "expired",
      notice: {
        outcome: "discarded",
        workoutName: "Push day",
        startedAt: STARTED_AT.toISOString(),
      },
    });
    expect(await db.workoutSessions.get(session.id)).toBeUndefined();
    expect(await db.exercises.toArray()).toEqual([bench, running]);
  });

  it("replaces an earlier notice with the new one", async () => {
    const { db } = await seededWithDoneSet();
    await db.meta.put({
      key: "sessionExpiryNotice",
      value: {
        outcome: "discarded",
        workoutName: "Legs",
        startedAt: "2026-11-01T10:00:00.000Z",
      },
    });

    await expireWorkoutSession(db, NEXT_DAY);

    expect((await getSessionExpiryNotice(db))?.workoutName).toBe("Push day");
  });

  describe("failure (criterion 19g)", () => {
    it("leaves the session in progress and writes no notice when the finish fails", async () => {
      const { db, bench, session } = await seededWithDoneSet();
      vi.spyOn(db.workoutSessions, "update").mockRejectedValueOnce(
        new Error("Quota exceeded"),
      );

      await expect(expireWorkoutSession(db, NEXT_DAY)).rejects.toThrow();

      vi.restoreAllMocks();
      expect(await db.workoutSessions.get(session.id)).toEqual(session);
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(await getSessionExpiryNotice(db)).toBeUndefined();
    });

    it("leaves the session in progress when writing the notice fails", async () => {
      const { db, session } = await seededWithDoneSet();
      vi.spyOn(db.meta, "put").mockRejectedValueOnce(new Error("Quota"));

      await expect(expireWorkoutSession(db, NEXT_DAY)).rejects.toThrow();

      vi.restoreAllMocks();
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "in-progress",
      );
    });

    it("expires the session on the next check after a failure", async () => {
      const { db, session } = await seededWithDoneSet();
      vi.spyOn(db.meta, "put").mockRejectedValueOnce(new Error("Quota"));
      await expect(expireWorkoutSession(db, NEXT_DAY)).rejects.toThrow();
      vi.restoreAllMocks();

      const retry = await expireWorkoutSession(db, NEXT_DAY);

      expect(retry.status).toBe("expired");
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      );
    });
  });

  describe("two windows checking at once (criterion 19g)", () => {
    it("finishes the session exactly once", async () => {
      const { db, bench } = await seededWithDoneSet();
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
      const update = vi.spyOn(db.exercises, "update");
      const otherUpdate = vi.spyOn(otherWindow.exercises, "update");

      const results = await Promise.all([
        expireWorkoutSession(db, NEXT_DAY),
        expireWorkoutSession(otherWindow, NEXT_DAY),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([
        "expired",
        "not-expired",
      ]);
      expect(update.mock.calls.length + otherUpdate.mock.calls.length).toBe(1);
      expect((await db.exercises.get(bench.id))?.measurement).toMatchObject({
        defaultLoadKg: 12,
      });
    });

    it("deletes a session with no done set exactly once", async () => {
      const db = databases.open();
      await seedPushDaySession(db);
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      const results = await Promise.all([
        expireWorkoutSession(db, NEXT_DAY),
        expireWorkoutSession(otherWindow, NEXT_DAY),
      ]);

      expect(results.filter((r) => r.status === "expired")).toHaveLength(1);
      expect(await db.workoutSessions.count()).toBe(0);
    });
  });
});

describe("finishedBy (workout-history criterion 24)", () => {
  it("stores finishedBy expiry on a session finished by expiry", async () => {
    const { db, session } = await seededWithDoneSet();

    await expireWorkoutSession(db, NEXT_DAY);

    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedBy: "expiry",
    });
  });
});
