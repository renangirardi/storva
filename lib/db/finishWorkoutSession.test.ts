import { afterEach, describe, expect, it, vi } from "vitest";
import { exerciseSchema } from "@/lib/domain/exercise";
import { workoutSessionSchema } from "@/lib/domain/workoutSession";
import {
  durationExercise,
  FIXTURE_CREATED_AT,
  fixtureId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  durationSet,
  loadSet,
  SAME_DAY,
  seedPushDaySession,
  withEntry,
} from "@/testing/sessionFixtures";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { StorvaDatabase } from "./storvaDatabase";

const DATABASE_NAME = "storva-finish-session-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const FINISHED_AT = SAME_DAY;
const CLOCK_NOW = new Date("2026-12-24T10:00:00.000Z");
let otherWindow: StorvaDatabase | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

/** Push day started, with the criterion 12 sets entered and marked done. */
async function seededCriterion12() {
  const db = databases.open(() => CLOCK_NOW);
  const seeded = await seedPushDaySession(db);
  const session = withEntry(
    withEntry(seeded.session, 0, {
      sets: [loadSet(10, 10), loadSet(10, 10), loadSet(12, 8)],
      restSec: 120,
    }),
    1,
    { sets: [durationSet(1800), durationSet(1500)] },
  );
  await db.workoutSessions.put(session);
  return { db, ...seeded, session };
}

describe("finishWorkoutSession", () => {
  it("finishes the session and writes the new defaults (criterion 12)", async () => {
    const { db, bench, running, workout, session } = await seededCriterion12();

    const result = await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect(result.status).toBe("finished");
    expect(await db.workoutSessions.get(session.id)).toEqual({
      ...session,
      status: "finished",
      finishedAt: FINISHED_AT.toISOString(),
      // workout-history Feature Brief criterion 24: a manual Finish now
      // stores it.
      finishedBy: "finish",
      updatedAt: CLOCK_NOW.toISOString(),
    });
    expect(await db.exercises.get(bench.id)).toEqual({
      ...bench,
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 120,
      updatedAt: CLOCK_NOW.toISOString(),
    });
    expect(await db.exercises.get(running.id)).toEqual({
      ...running,
      measurement: { kind: "duration", defaultDurationSec: 1800 },
      defaultRestSec: 60,
      updatedAt: CLOCK_NOW.toISOString(),
    });
    expect(await db.workouts.get(workout.id)).toEqual(workout);
  });

  it("stores a record the session schema accepts, with every set kept as it was", async () => {
    const { db, session } = await seededCriterion12();

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    const stored = await db.workoutSessions.get(session.id);
    expect(workoutSessionSchema.safeParse(stored).success).toBe(true);
    expect(stored?.exercises).toEqual(session.exercises);
  });

  it("returns one outcome per entry, in session order", async () => {
    const { db, session } = await seededCriterion12();

    const result = await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect(result).toEqual({
      status: "finished",
      outcomes: [
        {
          exerciseName: "Bench press",
          status: "updated",
          defaults: {
            measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
            defaultRestSec: 120,
          },
        },
        {
          exerciseName: "Running",
          status: "updated",
          defaults: {
            measurement: { kind: "duration", defaultDurationSec: 1800 },
            defaultRestSec: 60,
          },
        },
      ],
    });
  });

  it("ignores sets not done and keeps them in the stored session (criterion 13)", async () => {
    const db = databases.open();
    const { bench, session: started } = await seedPushDaySession(db);
    const session = withEntry(started, 0, {
      sets: [loadSet(10, 10), loadSet(10, 10), loadSet(20, 12, false)],
    });
    await db.workoutSessions.put(session);

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect((await db.exercises.get(bench.id))?.measurement).toEqual({
      kind: "load",
      defaultLoadKg: 10,
      defaultReps: 10,
    });
    expect(
      (await db.workoutSessions.get(session.id))?.exercises[0].sets[2].done,
    ).toBe(false);
  });

  it("leaves an exercise with no done set untouched, even with its rest edited (criterion 13)", async () => {
    const db = databases.open();
    const { running, session: started } = await seedPushDaySession(db);
    const session = withEntry(
      withEntry(started, 0, { sets: [loadSet(10, 10)] }),
      1,
      { restSec: 300 },
    );
    await db.workoutSessions.put(session);

    const result = await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect(await db.exercises.get(running.id)).toEqual(running);
    expect(result.status === "finished" && result.outcomes[1]).toEqual({
      exerciseName: "Running",
      status: "no-done-sets",
    });
  });

  it("skips a deleted exercise and one whose kind changed, and still finishes (criterion 17)", async () => {
    const db = databases.open();
    const { bench, running, session: started } = await seedPushDaySession(db);
    const session = withEntry(
      withEntry(started, 0, { sets: [loadSet(15, 5)] }),
      1,
      { sets: [durationSet(2000)] },
    );
    await db.workoutSessions.put(session);
    await db.exercises.delete(bench.id);
    // Only an import can change a kind; a load-based record with the same id.
    const changed = {
      ...running,
      measurement: { kind: "load" as const, defaultLoadKg: 5, defaultReps: 5 },
    };
    await db.exercises.put(changed);

    const result = await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect(result).toEqual({
      status: "finished",
      outcomes: [
        { exerciseName: "Bench press", status: "missing-exercise" },
        { exerciseName: "Running", status: "kind-changed" },
      ],
    });
    expect(await db.exercises.toArray()).toEqual([changed]);
    expect((await db.workoutSessions.get(session.id))?.status).toBe("finished");
  });

  it("keeps a load and reps edited higher during the session, because defaults only go up, with the session's rest and the edited name (criterion 23)", async () => {
    const db = databases.open();
    const { bench, session: started } = await seedPushDaySession(db);
    const session = withEntry(started, 0, {
      sets: [loadSet(10, 10), loadSet(12, 8)],
      restSec: 100,
    });
    await db.workoutSessions.put(session);
    await db.exercises.update(bench.id, {
      name: "Bench press (flat)",
      measurement: { kind: "load", defaultLoadKg: 15, defaultReps: 10 },
    });

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    // 12 kg x 8 is below the edited 15 kg x 10, so the pair stays; rest follows.
    expect(await db.exercises.get(bench.id)).toMatchObject({
      name: "Bench press (flat)",
      measurement: { kind: "load", defaultLoadKg: 15, defaultReps: 10 },
      defaultRestSec: 100,
      createdAt: FIXTURE_CREATED_AT,
    });
    expect(
      (await db.workoutSessions.get(session.id))?.exercises[0].exerciseName,
    ).toBe("Bench press");
  });

  it("raises a default edited during the session when the session went above it (criterion 23)", async () => {
    const { db, bench, running, session } = await seededCriterion12();
    await db.exercises.update(bench.id, {
      measurement: { kind: "load", defaultLoadKg: 11, defaultReps: 12 },
    });
    await db.exercises.update(running.id, {
      measurement: { kind: "duration", defaultDurationSec: 1700 },
    });

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect((await db.exercises.get(bench.id))?.measurement).toEqual({
      kind: "load",
      defaultLoadKg: 12,
      defaultReps: 8,
    });
    expect((await db.exercises.get(running.id))?.measurement).toEqual({
      kind: "duration",
      defaultDurationSec: 1800,
    });
  });

  it("keeps a duration edited higher during the session (criterion 23)", async () => {
    const { db, running, session } = await seededCriterion12();
    await db.exercises.update(running.id, {
      measurement: { kind: "duration", defaultDurationSec: 2400 },
    });

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect((await db.exercises.get(running.id))?.measurement).toEqual({
      kind: "duration",
      defaultDurationSec: 2400,
    });
  });

  it("stores a write-back that the exercise schema accepts and that has no -0 (criterion 21)", async () => {
    const db = databases.open();
    const { bench, session: started } = await seedPushDaySession(db);
    const session = withEntry(started, 0, {
      sets: [loadSet(20, 5)],
      restSec: -0,
    });
    await db.workoutSessions.put(session);

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    const stored = await db.exercises.get(bench.id);
    expect(exerciseSchema.safeParse(stored).success).toBe(true);
    expect(Object.is(stored?.defaultRestSec, 0)).toBe(true);
  });

  it("finishes a session whose finishedAt is earlier than startedAt (clock set back)", async () => {
    const { db, session } = await seededCriterion12();
    const earlier = new Date("2020-01-01T00:00:00.000Z");

    await finishWorkoutSession(db, session.id, earlier);

    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedAt: earlier.toISOString(),
    });
  });

  describe("atomicity (criterion 16)", () => {
    it("leaves the session in progress and every exercise unchanged when the second exercise write fails", async () => {
      const { db, bench, running, session } = await seededCriterion12();
      const update = db.exercises.update.bind(db.exercises);
      vi.spyOn(db.exercises, "update")
        .mockImplementationOnce(update)
        .mockRejectedValueOnce(new Error("Quota exceeded"));

      await expect(
        finishWorkoutSession(db, session.id, FINISHED_AT),
      ).rejects.toThrow("Quota exceeded");

      vi.restoreAllMocks();
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(await db.exercises.get(running.id)).toEqual(running);
      expect(await db.workoutSessions.get(session.id)).toEqual(session);
    });

    it("writes no default when the final session write fails", async () => {
      const { db, bench, session } = await seededCriterion12();
      vi.spyOn(db.workoutSessions, "update").mockRejectedValueOnce(
        new Error("Quota exceeded"),
      );

      await expect(
        finishWorkoutSession(db, session.id, FINISHED_AT),
      ).rejects.toThrow();

      vi.restoreAllMocks();
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "in-progress",
      );
    });
  });

  describe("a session already ended (criterion 16)", () => {
    it("writes nothing for a session already finished", async () => {
      const { db, bench, session } = await seededCriterion12();
      await finishWorkoutSession(db, session.id, FINISHED_AT);
      const after = await db.exercises.get(bench.id);

      const second = await finishWorkoutSession(db, session.id, NEXT_HOUR);

      expect(second).toEqual({ status: "not-in-progress" });
      expect(await db.exercises.get(bench.id)).toEqual(after);
      expect((await db.workoutSessions.get(session.id))?.finishedAt).toBe(
        FINISHED_AT.toISOString(),
      );
    });

    it("writes nothing for a session discarded in another window", async () => {
      const { db, bench, session } = await seededCriterion12();
      await db.workoutSessions.delete(session.id);

      expect(await finishWorkoutSession(db, session.id, FINISHED_AT)).toEqual({
        status: "not-in-progress",
      });
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(await db.workoutSessions.count()).toBe(0);
    });

    it("finishes exactly once when two windows finish at the same time", async () => {
      const { db, bench, session } = await seededCriterion12();
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      const results = await Promise.all([
        finishWorkoutSession(db, session.id, FINISHED_AT),
        finishWorkoutSession(otherWindow, session.id, NEXT_HOUR),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([
        "finished",
        "not-in-progress",
      ]);
      expect((await db.exercises.get(bench.id))?.measurement).toEqual({
        kind: "load",
        defaultLoadKg: 12,
        defaultReps: 8,
      });
    });
  });

  it("does not read or write the workout", async () => {
    const { db, session } = await seededCriterion12();
    const workoutGet = vi.spyOn(db.workouts, "get");

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect(workoutGet).not.toHaveBeenCalled();
  });

  it("finishes a session whose only done set belongs to a fresh duration exercise", async () => {
    const db = databases.open();
    const plank = durationExercise("Plank", { durationSec: 60, restSec: 30 });
    const { session: started } = await seedPushDaySession(db);
    await db.exercises.add(plank);
    const entry = {
      exerciseId: plank.id,
      exerciseName: "Plank",
      measurementKind: "duration" as const,
      plannedSets: 1,
      restSec: 45,
      done: true,
      sets: [
        {
          id: fixtureId(),
          kind: "duration" as const,
          durationSec: 90,
          done: true,
        },
      ],
    };
    const session = {
      ...started,
      exerciseIds: [plank.id],
      exercises: [entry],
    };
    await db.workoutSessions.put(session);

    await finishWorkoutSession(db, session.id, FINISHED_AT);

    expect(await db.exercises.get(plank.id)).toMatchObject({
      measurement: { kind: "duration", defaultDurationSec: 90 },
      defaultRestSec: 45,
    });
  });
});

const NEXT_HOUR = new Date(FINISHED_AT.getTime() + 60 * 60 * 1000);
