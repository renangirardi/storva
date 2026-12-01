import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  durationExercise,
  fixtureId,
  loadExercise,
  testDatabaseFactory,
  UUID_PATTERN,
} from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { createWorkout } from "./createWorkout";

const databases = testDatabaseFactory("storva-create-workout-test");
const NOW = new Date("2026-03-01T08:00:00.000Z");
const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

afterEach(() => databases.dispose());

async function seeded() {
  const db = databases.open(() => NOW);
  const bench = loadExercise("Bench press");
  const running = durationExercise("Running");
  await db.exercises.bulkAdd([bench, running]);
  return { db, bench, running };
}

function item(exerciseId: string, plannedSets = 3) {
  return { id: crypto.randomUUID(), exerciseId, plannedSets };
}

describe("createWorkout", () => {
  it("stores the exact record shape of scope item 1 (criterion 5)", async () => {
    const { db, bench, running } = await seeded();
    const items = [item(bench.id), item(running.id)];

    const result = await createWorkout(db, { name: "Push day", items });

    expect(result.status).toBe("created");
    const [stored] = await db.workouts.toArray();
    expect(Object.keys(stored).sort()).toEqual([
      "createdAt",
      "id",
      "items",
      "name",
      "updatedAt",
    ]);
    expect(stored.id).toMatch(UUID_PATTERN);
    expect(stored.name).toBe("Push day");
    expect(stored.items).toEqual(items);
    for (const storedItem of stored.items) {
      expect(Object.keys(storedItem).sort()).toEqual([
        "exerciseId",
        "id",
        "plannedSets",
      ]);
      expect(storedItem.id).toMatch(UUID_PATTERN);
    }
    expect(stored.createdAt).toMatch(ISO_8601);
    expect(stored.updatedAt).toBe(NOW.toISOString());
  });

  it("returns the stored workout", async () => {
    const { db, bench } = await seeded();

    const result = await createWorkout(
      db,
      { name: "Legs", items: [item(bench.id)] },
      { generateId: () => "00000000-0000-4000-8000-00000000abcd" },
    );

    expect(result).toEqual({
      status: "created",
      workout: await db.workouts.get("00000000-0000-4000-8000-00000000abcd"),
    });
  });

  it("saves the normalised name (criterion 9)", async () => {
    const { db, bench } = await seeded();

    await createWorkout(db, {
      name: "  Push   day  ",
      items: [item(bench.id)],
    });

    expect((await db.workouts.toArray())[0].name).toBe("Push day");
  });

  it("refuses a duplicate name ignoring case and writes nothing (criterion 12)", async () => {
    const { db, bench } = await seeded();
    await db.workouts.add(storedWorkout("Push day", [bench.id]));

    const result = await createWorkout(db, {
      name: "PUSH DAY",
      items: [item(bench.id)],
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.workouts.count()).toBe(1);
  });

  it("refuses an exercise deleted meanwhile and writes nothing", async () => {
    const { db, bench } = await seeded();
    const gone = fixtureId();

    const result = await createWorkout(db, {
      name: "Legs",
      items: [item(bench.id), item(gone)],
    });

    expect(result).toEqual({
      status: "missing-exercises",
      exerciseIds: [gone],
    });
    expect(await db.workouts.count()).toBe(0);
  });

  it("stores different plannedSets for the same exercise in two workouts (criterion 10)", async () => {
    const { db, bench } = await seeded();

    await createWorkout(db, { name: "Push day", items: [item(bench.id, 3)] });
    await createWorkout(db, { name: "Full body", items: [item(bench.id, 5)] });

    const sets = (await db.workouts.toArray())
      .map((workout) => [workout.name, workout.items[0].plannedSets])
      .sort();
    expect(sets).toEqual([
      ["Full body", 5],
      ["Push day", 3],
    ]);
  });

  it("throws a ZodError for invalid input and writes nothing", async () => {
    const { db } = await seeded();

    await expect(
      createWorkout(db, { name: "Legs", items: [] }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await db.workouts.count()).toBe(0);
  });

  it("does not change any exercise", async () => {
    const { db, bench, running } = await seeded();

    await createWorkout(db, { name: "Legs", items: [item(bench.id)] });

    expect(await db.exercises.toArray()).toEqual(
      expect.arrayContaining([bench, running]),
    );
  });
});
