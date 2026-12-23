import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { exerciseSchema } from "@/lib/domain/exercise";
import { formatFinishSummaryLine } from "@/lib/domain/formatFinishSummaryLine";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  loadSet,
  SAME_DAY,
  sessionOf,
  withEntry,
} from "@/testing/sessionFixtures";
import {
  damageExercise,
  seedDoneSession,
} from "@/testing/unreadableExerciseFixtures";
import { finishSessionRecord } from "./finishSessionRecord";
import { finishWorkoutSession } from "./finishWorkoutSession";
import type { StorvaDatabase } from "./storvaDatabase";

// unreadable-exercise-at-finish criteria 1, 2, 3, 5 and 6 on a real database.

const databases = testDatabaseFactory("storva-finish-unreadable-test");
const MESSAGE = "Exercise can't be read";
const SKIPPED =
  "Bench press: defaults not updated, the exercise can't be read.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function exerciseWarnings(): string[] {
  return vi
    .mocked(console.warn)
    .mock.calls.map((call) => String(call[0]))
    .filter((line) => line.includes(MESSAGE));
}

async function finishedLines(db: StorvaDatabase, sessionId: string) {
  const result = await finishWorkoutSession(db, sessionId, SAME_DAY);
  if (result.status !== "finished") {
    throw new Error("The session was not in progress");
  }
  return result.outcomes.map(formatFinishSummaryLine);
}

describe("Finish is not blocked by an unreadable exercise (criterion 1)", () => {
  it.each([
    ["measurement: null", { measurement: null }],
    ["an empty name", { name: "" }],
    ["muscleGroupIds as text", { muscleGroupIds: "Peito" }],
  ])(
    "finishes, leaves Bench press as it was and updates Running with %s",
    async (_name, damage) => {
      const db = databases.open();
      const { bench, running, session } = await seedDoneSession(db);
      const damaged = await damageExercise(db, bench.id, damage);

      const lines = await finishedLines(db, session.id);

      expect(lines).toEqual([SKIPPED, "Running: 40:00 · rest 60s"]);
      expect(await db.workoutSessions.get(session.id)).toMatchObject({
        status: "finished",
        finishedBy: "finish",
      });
      expect(await db.exercises.get(bench.id)).toEqual(damaged);
      expect(await db.exercises.get(running.id)).toMatchObject({
        measurement: { kind: "duration", defaultDurationSec: 2400 },
      });
    },
  );

  it("finishes and writes no exercise when every entry is unreadable", async () => {
    const db = databases.open();
    const { bench, running, session } = await seedDoneSession(db);
    const damagedBench = await damageExercise(db, bench.id, {
      measurement: null,
    });
    const damagedRunning = await damageExercise(db, running.id, { name: "" });
    const update = vi.spyOn(db.exercises, "update");

    const lines = await finishedLines(db, session.id);

    expect(lines).toEqual([
      SKIPPED,
      "Running: defaults not updated, the exercise can't be read.",
    ]);
    expect(update).not.toHaveBeenCalled();
    expect(await db.exercises.get(bench.id)).toEqual(damagedBench);
    expect(await db.exercises.get(running.id)).toEqual(damagedRunning);
    expect((await db.workoutSessions.get(session.id))?.status).toBe("finished");
    expect(exerciseWarnings()).toHaveLength(2);
  });
});

describe("A bad rest and another bad field", () => {
  it("skips the exercise whole, leaving the bad rest unrepaired", async () => {
    const db = databases.open();
    const { bench, session } = await seedDoneSession(db);
    const damaged = await damageExercise(db, bench.id, {
      name: "",
      defaultRestSec: -5,
    });

    const lines = await finishedLines(db, session.id);

    expect(lines[0]).toBe(SKIPPED);
    expect(await db.exercises.get(bench.id)).toEqual(damaged);
  });
});

describe("Finishing each row of the order of outcomes (criterion 2)", () => {
  it.each([
    [2, false, { measurement: undefined }, SKIPPED],
    [3, true, { measurement: { kind: 7 } }, SKIPPED],
    [
      4,
      true,
      { measurement: { kind: "cardio" } },
      "Bench press: exercise type changed, defaults unchanged",
    ],
    [5, false, { name: "" }, "Bench press: no sets done, defaults unchanged"],
  ])(
    "row %i succeeds and does not write to the exercise",
    async (_row, done, damage, line) => {
      const db = databases.open();
      const { bench, session } = await seedDoneSession(db);
      await db.workoutSessions.put(
        withEntry(session, 0, { sets: [loadSet(12, 8, done)] }),
      );
      const damaged = await damageExercise(db, bench.id, damage);

      const lines = await finishedLines(db, session.id);

      expect(lines[0]).toBe(line);
      expect(await db.exercises.get(bench.id)).toEqual(damaged);
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      );
    },
  );

  it("row 1 succeeds and does not recreate a missing exercise", async () => {
    const db = databases.open();
    const { bench, session } = await seedDoneSession(db);
    await db.exercises.delete(bench.id);

    const lines = await finishedLines(db, session.id);

    expect(lines[0]).toBe(
      "Bench press: exercise no longer exists, defaults unchanged",
    );
    expect(await db.exercises.get(bench.id)).toBeUndefined();
    expect((await db.workoutSessions.get(session.id))?.status).toBe("finished");
  });
});

describe("A record the write-back can fix is repaired (criterion 3)", () => {
  it("stores 12 kg x 8 and rest 90 over reps of 0, with no warning", async () => {
    const db = databases.open();
    const { bench, session } = await seedDoneSession(db);
    await damageExercise(db, bench.id, {
      measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 0 },
    });

    const lines = await finishedLines(db, session.id);

    const stored = await db.exercises.get(bench.id);
    expect(stored).toMatchObject({
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 90,
    });
    expect(exerciseSchema.safeParse(stored).success).toBe(true);
    expect(lines[0]).toBe("Bench press: 12 kg x 8 reps · rest 90s");
    expect(exerciseWarnings()).toEqual([]);
  });
});

/** A second in-progress Push day with the same, still damaged, exercises. */
async function startAgain(
  db: StorvaDatabase,
  seeded: Awaited<ReturnType<typeof seedDoneSession>>,
) {
  const { workout, bench, running } = seeded;
  const next = withEntry(sessionOf(workout, [bench, running]), 0, {
    sets: [loadSet(12, 8)],
  });
  await db.workoutSessions.add(next);
  return next;
}

describe("Exercise can't be read is logged (criterion 5)", () => {
  it.each([
    ["measurement: null", { measurement: null }, ["measurement"]],
    ["an empty name", { name: "" }, ["name"]],
    ["muscleGroupIds as text", { muscleGroupIds: "Peito" }, ["muscleGroupIds"]],
  ])(
    "warns once with the schema paths only for %s",
    async (_name, damage, issuePaths) => {
      const db = databases.open();
      const { bench, session } = await seedDoneSession(db);
      await damageExercise(db, bench.id, damage);

      await finishedLines(db, session.id);

      const warnings = exerciseWarnings();
      expect(warnings).toHaveLength(1);
      expect(JSON.parse(warnings[0])).toEqual({
        timestamp: expect.any(String),
        level: "warn",
        message: MESSAGE,
        context: { issuePaths },
      });
    },
  );

  it("logs nothing more for a second session in the same app run, and once again in a new one", async () => {
    const db = databases.open();
    const seeded = await seedDoneSession(db);
    await damageExercise(db, seeded.bench.id, { measurement: null });
    await finishedLines(db, seeded.session.id);

    const second = await startAgain(db, seeded);
    await finishedLines(db, second.id);
    expect(exerciseWarnings()).toHaveLength(1);

    const third = await startAgain(db, seeded);
    vi.resetModules();
    const newRun = await import("./finishWorkoutSession");
    await newRun.finishWorkoutSession(db, third.id, SAME_DAY);
    expect(exerciseWarnings()).toHaveLength(2);
  });
});

describe("A malformed session still fails the finish (criterion 6)", () => {
  it.each([
    ["a done set of 600 kg", { sets: [loadSet(600, 5)] }],
    ["a session rest of 1801", { restSec: 1801 }],
  ])(
    "throws, writes nothing and logs nothing with %s and an unreadable exercise",
    async (_name, change) => {
      const db = databases.open();
      const { bench, running, session } = await seedDoneSession(db);
      // Running comes after the bad entry and Bench press is itself damaged.
      const damaged = await damageExercise(db, bench.id, {
        measurement: null,
      });
      const malformed = withEntry(session, 0, change);
      await db.workoutSessions.put(malformed);

      // Called directly: finishWorkoutSession parses the session before this,
      // and the order inside finishSessionRecord is what is under test.
      await expect(
        db.transaction("rw", [db.workoutSessions, db.exercises], () =>
          finishSessionRecord(db, malformed, SAME_DAY, "finish"),
        ),
      ).rejects.toBeInstanceOf(ZodError);

      expect(await db.exercises.get(bench.id)).toEqual(damaged);
      expect(await db.exercises.get(running.id)).toEqual(running);
      expect(await db.workoutSessions.get(session.id)).toEqual(malformed);
      expect(exerciseWarnings()).toEqual([]);
    },
  );
});
