import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { exerciseSchema } from "@/lib/domain/exercise";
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
      // workout-history criterion 24: finishedBy is now required.
      () => finishSessionRecord(db, session, SAME_DAY, "finish"),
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
        // workout-history criterion 24: finishedBy is now required.
        finishSessionRecord(db, session, SAME_DAY, "finish"),
      ),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
    expect((await db.workoutSessions.get(session.id))?.status).toBe(
      "in-progress",
    );
  });
});

describe("finishSessionRecord finishedBy (workout-history criterion 24)", () => {
  it.each(["finish", "expiry"] as const)(
    "writes finishedBy %s with status and finishedAt",
    async (finishedBy) => {
      const db = databases.open();
      const { session: started } = await seedPushDaySession(db);
      const session = withEntry(started, 0, { sets: [loadSet(15, 5)] });
      await db.workoutSessions.put(session);

      await db.transaction("rw", [db.workoutSessions, db.exercises], () =>
        finishSessionRecord(db, session, SAME_DAY, finishedBy),
      );

      expect(await db.workoutSessions.get(session.id)).toEqual({
        ...session,
        status: "finished",
        finishedAt: SAME_DAY.toISOString(),
        finishedBy,
        updatedAt: expect.any(String),
      });
    },
  );
});

describe("finishSessionRecord rest (finish-keeps-rest-default criteria 5 and 6)", () => {
  async function finish(
    db: ReturnType<typeof databases.open>,
    started: Parameters<typeof withEntry>[0],
    sessionRestSec: number,
  ) {
    const session = withEntry(started, 0, {
      sets: [loadSet(12, 8)],
      restSec: sessionRestSec,
    });
    await db.workoutSessions.put(session);
    return db.transaction("rw", [db.workoutSessions, db.exercises], () =>
      finishSessionRecord(db, session, SAME_DAY, "finish"),
    );
  }

  it("writes only measurement and updatedAt when the stored rest is valid", async () => {
    const db = databases.open();
    const { bench, session } = await seedPushDaySession(db);

    await finish(db, session, 120);

    const stored = await db.exercises.get(bench.id);
    expect(stored).toMatchObject({
      ...bench,
      updatedAt: expect.any(String),
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 90,
    });
  });

  it.each([-5, 1801, 1.5])(
    "repairs a stored rest of %s with the session's rest",
    async (bad) => {
      const db = databases.open();
      const { bench, session } = await seedPushDaySession(db);
      await db.exercises.update(bench.id, { defaultRestSec: bad });

      const outcomes = await finish(db, session, 90);

      const stored = await db.exercises.get(bench.id);
      expect(stored).toMatchObject({ defaultRestSec: 90 });
      expect(exerciseSchema.safeParse(stored).success).toBe(true);
      expect(outcomes[0]).toMatchObject({
        status: "updated",
        defaults: { defaultRestSec: 90 },
      });
    },
  );

  it("keeps a rest of 45 saved in Edit exercise during the session, not the session's 90 (criterion 2)", async () => {
    const db = databases.open();
    const { bench, session } = await seedPushDaySession(db);
    await db.exercises.update(bench.id, { defaultRestSec: 45 });

    const outcomes = await finish(db, session, 90);

    expect(await db.exercises.get(bench.id)).toMatchObject({
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 45,
    });
    expect(outcomes[0]).toMatchObject({ defaults: { defaultRestSec: 45 } });
  });

  it("keeps a stored rest of 0 when the session's rest is 120", async () => {
    const db = databases.open();
    const { bench, session } = await seedPushDaySession(db);
    await db.exercises.update(bench.id, { defaultRestSec: 0 });

    await finish(db, session, 120);

    const stored = await db.exercises.get(bench.id);
    expect(Object.is(stored?.defaultRestSec, 0)).toBe(true);
  });

  it("repairs a bad stored rest from a session rest of -0 by storing 0, never -0", async () => {
    const db = databases.open();
    const { bench, session } = await seedPushDaySession(db);
    await db.exercises.update(bench.id, { defaultRestSec: -5 });

    await finish(db, session, -0);

    const stored = await db.exercises.get(bench.id);
    expect(Object.is(stored?.defaultRestSec, 0)).toBe(true);
    expect(exerciseSchema.safeParse(stored).success).toBe(true);
  });

  it("refuses to finish and writes nothing when the stored rest and the session rest both fail the schema", async () => {
    const db = databases.open();
    const { bench, session } = await seedPushDaySession(db);
    await db.exercises.update(bench.id, { defaultRestSec: -5 });
    const before = await db.exercises.get(bench.id);

    await expect(finish(db, session, 1801)).rejects.toBeInstanceOf(ZodError);

    expect(await db.exercises.get(bench.id)).toEqual(before);
    expect((await db.workoutSessions.get(session.id))?.status).toBe(
      "in-progress",
    );
  });
});
