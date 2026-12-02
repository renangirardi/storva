import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  loadSet,
  SAME_DAY,
  seedPushDaySession,
  withEntry,
} from "@/testing/sessionFixtures";
import { finishSessionRecord } from "./finishSessionRecord";

const databases = testDatabaseFactory("storva-finish-record-test");

afterEach(() => databases.dispose());

describe("finishSessionRecord", () => {
  it("marks the session finished at now and returns one outcome per entry", async () => {
    const db = databases.open();
    const { session: started } = await seedPushDaySession(db);
    const session = withEntry(started, 0, { sets: [loadSet(15, 5)] });
    await db.workoutSessions.put(session);

    const outcomes = await db.transaction(
      "rw",
      [db.workoutSessions, db.exercises],
      () => finishSessionRecord(db, session, SAME_DAY),
    );

    expect(outcomes.map((o) => o.status)).toEqual(["updated", "no-done-sets"]);
    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedAt: SAME_DAY.toISOString(),
    });
  });

  it("refuses a write-back the exercise schema would reject, writing nothing", async () => {
    const db = databases.open();
    const { bench, session: started } = await seedPushDaySession(db);
    // A value only a malformed caller could pass: 600 kg is out of range.
    const session = withEntry(started, 0, { sets: [loadSet(600, 5)] });

    await expect(
      db.transaction("rw", [db.workoutSessions, db.exercises], () =>
        finishSessionRecord(db, session, SAME_DAY),
      ),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
    expect((await db.workoutSessions.get(session.id))?.status).toBe(
      "in-progress",
    );
  });
});
