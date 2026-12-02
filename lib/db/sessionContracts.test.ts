import { afterEach, describe, expect, it, vi } from "vitest";
import { describeDeleteBlockers } from "@/lib/domain/exerciseDeleteBlockers";
import { shouldShowUpdateBanner } from "@/lib/domain/shouldShowUpdateBanner";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addRawSessions,
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  unreadableRecord,
  withEntry,
} from "@/testing/sessionFixtures";
import { deleteExercise } from "./deleteExercise";
import { deleteWorkout } from "./deleteWorkout";
import { discardUnreadableSession } from "./discardUnreadableSession";
import { discardWorkoutSession } from "./discardWorkoutSession";
import { expireWorkoutSession } from "./expireWorkoutSession";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { hasInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

// Criteria 19e and 22: the three other features read only `status`,
// `workoutId` and `exerciseIds`, so writing them right is the whole contract.
const databases = testDatabaseFactory("storva-session-contracts-test");

afterEach(() => databases.dispose());

const IN_PROGRESS_EXERCISE_MESSAGE =
  "This exercise is part of the workout in progress. Finish or discard that workout first.";

async function running() {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = withEntry(seeded.session, 0, { sets: [loadSet(10, 10)] });
  await db.workoutSessions.put(session);
  return { db, ...seeded, session };
}

async function bannerAllowed(db: StorvaDatabase): Promise<boolean> {
  return shouldShowUpdateBanner({
    updateWaiting: true,
    dismissed: false,
    sessionActivity: (await hasInProgressSession(db)) ? "in-progress" : "idle",
  });
}

describe("while a session is in progress (criterion 22)", () => {
  it("suppresses the update banner", async () => {
    const { db } = await running();

    expect(await bannerAllowed(db)).toBe(false);
  });

  it("blocks deleting one of its exercises with exercise-management's message", async () => {
    const { db, bench } = await running();
    await db.workouts.clear();

    const result = await deleteExercise(db, bench.id);

    expect(
      result.status === "blocked" && describeDeleteBlockers(result.blockers),
    ).toEqual([IN_PROGRESS_EXERCISE_MESSAGE]);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("blocks deleting its workout", async () => {
    const { db, workout } = await running();

    expect(await deleteWorkout(db, workout.id)).toEqual({
      status: "in-progress",
    });
  });
});

describe.each<[string, (db: StorvaDatabase, id: string) => Promise<unknown>]>([
  ["finish", (db, id) => finishWorkoutSession(db, id, SAME_DAY)],
  ["discard", (db, id) => discardWorkoutSession(db, id)],
  ["expiry", (db) => expireWorkoutSession(db, NEXT_DAY)],
])("after %s (criteria 19e and 22)", (_label, end) => {
  it("lets the update banner appear again", async () => {
    const { db, session } = await running();

    await end(db, session.id);

    expect(await bannerAllowed(db)).toBe(true);
  });

  it("allows deleting the workout, then its exercises", async () => {
    const { db, session, workout, bench, running: run } = await running();

    await end(db, session.id);

    expect(await deleteWorkout(db, workout.id)).toEqual({ status: "deleted" });
    expect(await deleteExercise(db, bench.id)).toEqual({ status: "deleted" });
    expect(await deleteExercise(db, run.id)).toEqual({ status: "deleted" });
  });
});

describe("with unreadable records (criterion 24k)", () => {
  async function unreadableOfPushDay() {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const seeded = await seedPushDay(db);
    const fields = {
      workoutId: seeded.workout.id,
      exerciseIds: [seeded.bench.id],
    };
    await addRawSessions(
      db,
      unreadableRecord({ id: "a", ...fields }),
      unreadableRecord({ id: "b", ...fields }),
    );
    return { db, ...seeded };
  }

  async function exerciseDelete(db: StorvaDatabase, id: string) {
    const result = await deleteExercise(db, id);
    return result.status === "blocked"
      ? describeDeleteBlockers(result.blockers)
      : result.status;
  }

  it("suppresses the banner and blocks both deletes until the last one is discarded", async () => {
    const { db, workout, bench } = await unreadableOfPushDay();

    await discardUnreadableSession(db, "a");

    expect(await bannerAllowed(db)).toBe(false);
    expect(await deleteWorkout(db, workout.id)).toEqual({
      status: "in-progress",
    });
    await db.workouts.clear();
    expect(await exerciseDelete(db, bench.id)).toEqual([
      IN_PROGRESS_EXERCISE_MESSAGE,
    ]);

    await discardUnreadableSession(db, "b");

    expect(await bannerAllowed(db)).toBe(true);
    expect(await exerciseDelete(db, bench.id)).toBe("deleted");
  });

  it("allows deleting the workout once the last one is discarded", async () => {
    const { db, workout } = await unreadableOfPushDay();

    await discardUnreadableSession(db, "a");
    await discardUnreadableSession(db, "b");

    expect(await deleteWorkout(db, workout.id)).toEqual({ status: "deleted" });
  });

  it.each<[string, Record<string, unknown>]>([
    ["missing", {}],
    ["not an array", { exerciseIds: 5, workoutId: 5 }],
    ["not valid keys", { exerciseIds: [null, {}], workoutId: null }],
  ])(
    "still allows deletes when its own fields are %s",
    async (_label, extra) => {
      const db = databases.open();
      const { workout, bench } = await seedPushDay(db);
      await addRawSessions(db, unreadableRecord(extra));

      expect(await deleteWorkout(db, workout.id)).toEqual({
        status: "deleted",
      });
      expect(await exerciseDelete(db, bench.id)).toBe("deleted");
    },
  );
});
