import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { NEXT_DAY, STARTED_AT } from "@/testing/sessionFixtures";
import {
  damageExercise,
  seedDoneSession,
} from "@/testing/unreadableExerciseFixtures";
import { expireWorkoutSession } from "./expireWorkoutSession";
import { getSessionExpiryNotice } from "./getSessionExpiryNotice";

const databases = testDatabaseFactory("storva-expire-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("Expiry is not blocked by an unreadable exercise (criterion 4)", () => {
  it("finishes on the first check, keeps the notice's shape and writes nothing on the second", async () => {
    const db = databases.open();
    const { bench, running, session } = await seedDoneSession(db);
    const damaged = await damageExercise(db, bench.id, { measurement: null });

    const result = await expireWorkoutSession(db, NEXT_DAY);

    const notice = {
      outcome: "finished",
      workoutName: "Push day",
      startedAt: STARTED_AT.toISOString(),
    };
    expect(result).toEqual({ status: "expired", notice });
    expect(await getSessionExpiryNotice(db)).toStrictEqual(notice);
    const finished = await db.workoutSessions.get(session.id);
    expect(finished).toMatchObject({
      status: "finished",
      finishedBy: "expiry",
    });
    expect(await db.exercises.get(bench.id)).toEqual(damaged);
    const updated = await db.exercises.get(running.id);
    expect(updated).toMatchObject({
      measurement: { kind: "duration", defaultDurationSec: 2400 },
    });

    const writes = [
      vi.spyOn(db.workoutSessions, "update"),
      vi.spyOn(db.exercises, "update"),
      vi.spyOn(db.meta, "put"),
    ];
    expect(await expireWorkoutSession(db, NEXT_DAY)).toEqual({
      status: "not-expired",
    });
    for (const write of writes) {
      expect(write).not.toHaveBeenCalled();
    }
    expect(await db.workoutSessions.get(session.id)).toEqual(finished);
    expect(await db.exercises.get(running.id)).toEqual(updated);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
