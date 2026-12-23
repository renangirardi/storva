import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { STARTED_AT } from "@/testing/sessionFixtures";
import {
  addRawExercises,
  damageExercise,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { startWorkoutSession } from "./startWorkoutSession";

// Feature: unreadable-exercise-in-workouts, criterion 5.
const databases = testDatabaseFactory("storva-start-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

type Kind = "readable" | "unreadable" | "missing";

/** A `Push day` holding one item of each kind, in order. */
async function seeded(
  kinds: readonly Kind[],
  damage: Record<string, unknown> = { measurement: null },
) {
  const db = databases.open();
  const ids: string[] = [];
  for (const [index, kind] of kinds.entries()) {
    if (kind === "missing") {
      ids.push(fixtureId());
      continue;
    }
    const exercise = loadExercise(`Exercise ${index}`);
    await addRawExercises(db, exercise);
    if (kind === "unreadable") {
      await damageExercise(db, exercise.id, damage);
    }
    ids.push(exercise.id);
  }
  const workout = storedWorkout("Push day", ids);
  await db.workouts.add(workout);
  const start = () => startWorkoutSession(db, workout.id, STARTED_AT);
  return { db, ids, start };
}

function warnedLines() {
  return vi.mocked(console.warn).mock.calls.map(([line]) => String(line));
}

const unreadableWarning = (path: string) => ({
  level: "warn",
  message: "Exercise can't be read",
  context: { issuePaths: [path] },
});

describe("startWorkoutSession with an unreadable exercise", () => {
  it.each<[readonly Kind[], string]>([
    [["unreadable"], "unreadable-exercise"],
    [["readable", "unreadable"], "unreadable-exercise"],
    [["unreadable", "missing"], "unreadable-exercise"],
    [["missing", "unreadable"], "missing-exercise"],
    [["readable", "unreadable", "missing"], "unreadable-exercise"],
    [["readable", "missing", "unreadable"], "missing-exercise"],
  ])("answers %j with %s and creates no session", async (kinds, status) => {
    const { db, start } = await seeded(kinds);

    expect(await start()).toEqual({ status });
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it.each([
    ["measurement is null", { measurement: null }],
    ['name is ""', { name: "" }],
    ["defaultRestSec is -5", { defaultRestSec: -5 }],
    ['createdAt is "yesterday"', { createdAt: "yesterday" }],
  ])("refuses an exercise whose %s", async (_case, damage) => {
    const { db, start } = await seeded(["unreadable"], damage);

    expect(await start()).toEqual({ status: "unreadable-exercise" });
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it('starts when the only damage is muscleGroupIds: "Peito"', async () => {
    const { db, start } = await seeded(["unreadable"], {
      muscleGroupIds: "Peito",
    });

    expect((await start()).status).toBe("started");
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("keeps the running session when an exercise is damaged after Start", async () => {
    const { db, ids, start } = await seeded(["readable"]);
    const first = await start();
    await damageExercise(db, ids[0], { measurement: null });

    const again = await start();

    expect(first.status).toBe("started");
    expect(again).toEqual({ ...first, status: "already-in-progress" });
  });

  it("logs the unreadable exercise once over two starts, without its values", async () => {
    const { ids, start } = await seeded(["unreadable"]);

    await start();
    await start();

    const lines = warnedLines();
    expect(lines.map((line) => JSON.parse(line))).toMatchObject([
      unreadableWarning("measurement"),
    ]);
    expect(lines[0]).not.toContain("Exercise 0");
    expect(lines[0]).not.toContain(ids[0]);
  });

  it("logs every unreadable exercise of the workout once, not only the first", async () => {
    const { db, ids, start } = await seeded([
      "missing",
      "unreadable",
      "readable",
      "unreadable",
    ]);
    await damageExercise(db, ids[3], { measurement: {}, defaultRestSec: -5 });

    await start();
    await start();

    const logged = warnedLines().map((line) => JSON.parse(line));
    expect(logged).toHaveLength(2);
    expect(logged[0]).toMatchObject(unreadableWarning("measurement"));
    expect(logged[1].context.issuePaths).toContain("defaultRestSec");
  });

  it("rejects on a database error instead of refusing", async () => {
    const { db, start } = await seeded(["readable"]);
    const store = spyOnStore("exercises", "get", () => true);

    await expect(start()).rejects.toThrow();
    expect(store.failures).toBeGreaterThan(0);
    expect(await db.workoutSessions.count()).toBe(0);
  });
});
