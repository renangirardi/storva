import { afterEach, describe, expect, it, vi } from "vitest";
import { inProgressSessionSchema } from "@/lib/domain/workoutSession";
import {
  fixtureId,
  testDatabaseFactory,
  UUID_PATTERN,
} from "@/testing/exerciseFixtures";
import {
  addRawSessions,
  durationSet,
  loadSet,
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  STARTED_AT,
  unreadableRecord,
  withEntry,
  withoutIds,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { startWorkoutSession } from "./startWorkoutSession";
import { StorvaDatabase } from "./storvaDatabase";

const DATABASE_NAME = "storva-start-session-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

afterEach(async () => {
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

describe("startWorkoutSession", () => {
  it("stores one in-progress record in the criterion 2 shape", async () => {
    const db = databases.open();
    const { bench, running, workout } = await seedPushDay(db);

    const result = await startWorkoutSession(db, workout.id, STARTED_AT);

    expect(result.status).toBe("started");
    const records = await db.workoutSessions.toArray();
    expect(records).toHaveLength(1);
    const [stored] = records;
    expect(inProgressSessionSchema.safeParse(stored).success).toBe(true);
    expect(stored).toMatchObject({
      status: "in-progress",
      workoutId: workout.id,
      workoutName: "Push day",
      startedAt: STARTED_AT.toISOString(),
      exerciseIds: [bench.id, running.id],
    });
    expect(stored.id).toMatch(UUID_PATTERN);
    expect("finishedAt" in stored).toBe(false);
    const [benchEntry, runningEntry] = stored.exercises;
    expect(benchEntry).toMatchObject({
      plannedSets: 3,
      restSec: 90,
      done: false,
    });
    expect(withoutIds(benchEntry.sets)).toEqual(
      Array(3).fill({ kind: "load", loadKg: 10, reps: 10, done: false }),
    );
    expect(runningEntry).toMatchObject({ plannedSets: 2, restSec: 60 });
    expect(withoutIds(runningEntry.sets)).toEqual(
      Array(2).fill({ kind: "duration", durationSec: 1800, done: false }),
    );
    const setIds = stored.exercises.flatMap((e) => e.sets.map((s) => s.id));
    expect(new Set(setIds).size).toBe(5);
    for (const id of setIds) {
      expect(id).toMatch(UUID_PATTERN);
    }
  });

  it("returns the running session and creates nothing while one is in progress (criterion 3)", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    const legs = storedWorkout("Legs", [session.exerciseIds[0]]);
    await db.workouts.add(legs);

    const result = await startWorkoutSession(db, legs.id, STARTED_AT);

    expect(result).toEqual({ status: "already-in-progress", session });
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("creates one session for two Start taps in a row (criterion 3)", async () => {
    const db = databases.open();
    const { workout } = await seedPushDay(db);

    const results = await Promise.all([
      startWorkoutSession(db, workout.id, STARTED_AT),
      startWorkoutSession(db, workout.id, STARTED_AT),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      "already-in-progress",
      "started",
    ]);
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("creates one session when two windows start at the same time", async () => {
    const db = databases.open();
    const { workout } = await seedPushDay(db);
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await Promise.all([
      startWorkoutSession(db, workout.id, STARTED_AT),
      startWorkoutSession(otherWindow, workout.id, STARTED_AT),
    ]);

    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("creates nothing for a workout deleted in another window (criterion 4)", async () => {
    const db = databases.open();
    const { workout } = await seedPushDay(db);
    await db.workouts.delete(workout.id);

    expect(await startWorkoutSession(db, workout.id, STARTED_AT)).toEqual({
      status: "workout-not-found",
    });
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("creates nothing for a workout with a dangling exerciseId (criterion 4)", async () => {
    const db = databases.open();
    const { bench } = await seedPushDay(db);
    const broken = storedWorkout("Imported", [bench.id, fixtureId()]);
    await db.workouts.add(broken);

    expect(await startWorkoutSession(db, broken.id, STARTED_AT)).toEqual({
      status: "missing-exercise",
    });
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("starts again after a finished session exists in history", async () => {
    const db = databases.open();
    const { session, workout } = await seedPushDaySession(db);
    await db.workoutSessions.update(session.id, {
      status: "finished",
      finishedAt: STARTED_AT.toISOString(),
    });

    expect((await startWorkoutSession(db, workout.id, STARTED_AT)).status).toBe(
      "started",
    );
  });

  it("pre-fills the next start from the defaults the last finish wrote (criterion 19)", async () => {
    const db = databases.open();
    const { workout, session } = await seedPushDaySession(db);
    await db.workoutSessions.put(
      withEntry(
        withEntry(session, 0, {
          sets: [loadSet(10, 10), loadSet(10, 10), loadSet(12, 8)],
          restSec: 120,
        }),
        1,
        { sets: [durationSet(1800), durationSet(1500)] },
      ),
    );
    await finishWorkoutSession(db, session.id, SAME_DAY);

    const next = await startWorkoutSession(db, workout.id, SAME_DAY);

    if (next.status !== "started") {
      throw new Error(`Expected a new session, got ${next.status}`);
    }
    const [bench, running] = next.session.exercises;
    expect(bench.restSec).toBe(120);
    expect(withoutIds(bench.sets)).toEqual(
      Array(3).fill({ kind: "load", loadKg: 12, reps: 8, done: false }),
    );
    expect(running.restSec).toBe(60);
    expect(withoutIds(running.sets)).toEqual(
      Array(2).fill({ kind: "duration", durationSec: 1800, done: false }),
    );
  });

  it("never writes the workout", async () => {
    const db = databases.open();
    const { workout } = await seedPushDay(db);

    await startWorkoutSession(db, workout.id, STARTED_AT);

    expect(await db.workouts.get(workout.id)).toEqual(workout);
  });
});

describe("with an unreadable record in progress", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(["an existing", "a missing"])(
    "refuses to start %s workout and writes nothing (criterion 24e)",
    async (which) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const db = databases.open();
      const { workout } = await seedPushDay(db);
      await addRawSessions(db, unreadableRecord());

      const result = await startWorkoutSession(
        db,
        which === "a missing" ? fixtureId() : workout.id,
        STARTED_AT,
      );

      // Checked before the workout, so a missing one gives the same answer.
      expect(result).toEqual({ status: "unreadable-in-progress" });
      expect(await db.workoutSessions.count()).toBe(1);
    },
  );

  // Fixture ids start with 0; "!" sorts before them all and "~" after.
  it.each(["!", "~"])(
    "opens the readable session beside one with id %s (criterion 24g)",
    async (id) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const db = databases.open();
      const { workout, session } = await seedPushDaySession(db);
      await addRawSessions(db, unreadableRecord({ id }));

      expect(await startWorkoutSession(db, workout.id, STARTED_AT)).toEqual({
        status: "already-in-progress",
        session,
      });
      expect(await db.workoutSessions.count()).toBe(2);
    },
  );
});
