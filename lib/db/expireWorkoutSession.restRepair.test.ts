import { afterEach, describe, expect, it } from "vitest";
import { exerciseSchema } from "@/lib/domain/exercise";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  loadSet,
  NEXT_DAY,
  seedPushDaySession,
  withEntry,
} from "@/testing/sessionFixtures";
import { expireWorkoutSession } from "./expireWorkoutSession";

// finish-keeps-rest-default criteria 4 and 6: expiry repairs a stored rest
// that fails the schema with the session's rest, and never writes a valid one.

const databases = testDatabaseFactory("storva-expire-rest-repair-test");

afterEach(() => databases.dispose());

async function seeded(sessionRestSec: number) {
  const db = databases.open();
  const data = await seedPushDaySession(db);
  const session = withEntry(data.session, 0, {
    sets: [loadSet(10, 10), loadSet(12, 8)],
    restSec: sessionRestSec,
  });
  await db.workoutSessions.put(session);
  return { db, ...data, session };
}

describe("expireWorkoutSession rest (finish-keeps-rest-default)", () => {
  it("expires a session with a stored rest of 90 and a session rest of 120 without writing 120 (criterion 4)", async () => {
    const { db, bench, running, session } = await seeded(120);

    await expireWorkoutSession(db, NEXT_DAY);

    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedBy: "expiry",
    });
    expect(await db.exercises.get(bench.id)).toMatchObject({
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 90,
    });
    expect(await db.exercises.get(running.id)).toEqual(running);
  });

  it.each([-5, 1801, 1.5])(
    "repairs a stored rest of %s with the session's rest of 90 and finishes with finishedBy expiry (criterion 6)",
    async (bad) => {
      const { db, bench, session } = await seeded(90);
      await db.exercises.update(bench.id, { defaultRestSec: bad });

      const result = await expireWorkoutSession(db, NEXT_DAY);

      expect(result.status).toBe("expired");
      expect(await db.workoutSessions.get(session.id)).toMatchObject({
        status: "finished",
        finishedBy: "expiry",
      });
      const stored = await db.exercises.get(bench.id);
      expect(stored).toMatchObject({
        measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
        defaultRestSec: 90,
      });
      expect(exerciseSchema.safeParse(stored).success).toBe(true);
    },
  );
});
