import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { ExerciseSaveInput } from "@/lib/domain/exercise";
import {
  FIXTURE_MUSCLE_GROUP_ID,
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
  UUID_PATTERN,
} from "@/testing/exerciseFixtures";
import { createExercise } from "./createExercise";
import type { StorvaDatabase } from "./storvaDatabase";

const databases = testDatabaseFactory("storva-create-exercise-test");
const NOW = new Date("2026-03-04T05:06:07.000Z");
const FIXED_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

// Valid apart from what a row overrides; never reaches the database.
const INVALID_BASE: ExerciseSaveInput = {
  name: "Bench press",
  measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
  defaultRestSec: 90,
  muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
};

// Setup only: the save rule needs the `id` of a group the database holds.
async function benchInput(db: StorvaDatabase): Promise<ExerciseSaveInput> {
  return {
    name: "Bench press",
    measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
    defaultRestSec: 90,
    muscleGroupIds: [await seededGroupId(db)],
  };
}

async function runningInput(db: StorvaDatabase): Promise<ExerciseSaveInput> {
  return {
    name: "Running",
    measurement: { kind: "duration", defaultDurationSec: 1800 },
    defaultRestSec: 60,
    muscleGroupIds: [await seededGroupId(db)],
  };
}

afterEach(() => databases.dispose());

describe("createExercise", () => {
  it("stores a load-based exercise in the architecture 4.3 shape (criterion 5)", async () => {
    const db = databases.open(() => NOW);

    const input = await benchInput(db);
    await createExercise(db, input, { generateId: () => FIXED_ID });

    expect(await db.exercises.toArray()).toEqual([
      {
        id: FIXED_ID,
        name: "Bench press",
        measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
        defaultRestSec: 90,
        muscleGroupIds: input.muscleGroupIds,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    ]);
  });

  it("stores a duration-based exercise with no load or reps field (criterion 6)", async () => {
    const db = databases.open(() => NOW);

    const input = await runningInput(db);
    const result = await createExercise(db, input, {
      generateId: () => FIXED_ID,
    });

    expect(result).toEqual({
      status: "created",
      exercise: {
        id: FIXED_ID,
        name: "Running",
        measurement: { kind: "duration", defaultDurationSec: 1800 },
        defaultRestSec: 60,
        muscleGroupIds: input.muscleGroupIds,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    });
  });

  it("gives a new exercise a UUID id by default", async () => {
    const db = databases.open();

    const result = await createExercise(db, await benchInput(db));

    expect(result.status === "created" && result.exercise.id).toMatch(
      UUID_PATTERN,
    );
  });

  it("drops a stray load field from a duration-based input", async () => {
    const db = databases.open();
    const withStrayFields = {
      ...(await runningInput(db)),
      measurement: {
        kind: "duration",
        defaultDurationSec: 1800,
        defaultLoadKg: 10,
        defaultReps: 10,
      },
    } as ExerciseSaveInput;

    await createExercise(db, withStrayFields, { generateId: () => FIXED_ID });

    expect((await db.exercises.get(FIXED_ID))?.measurement).toEqual({
      kind: "duration",
      defaultDurationSec: 1800,
    });
  });

  it("stores the normalised name (criterion 10)", async () => {
    const db = databases.open();

    await createExercise(
      db,
      { ...(await benchInput(db)), name: "  Bench   press  " },
      { generateId: () => FIXED_ID },
    );

    expect((await db.exercises.get(FIXED_ID))?.name).toBe("Bench press");
  });

  it("stores markup in a name as typed", async () => {
    const db = databases.open();

    await createExercise(
      db,
      { ...(await benchInput(db)), name: "<b>Squat</b>" },
      { generateId: () => FIXED_ID },
    );

    expect((await db.exercises.get(FIXED_ID))?.name).toBe("<b>Squat</b>");
  });

  it("refuses a name already taken ignoring case and writes nothing", async () => {
    const db = databases.open();
    const existing = loadExercise("Bench press");
    await db.exercises.add(existing);

    const result = await createExercise(db, {
      ...(await benchInput(db)),
      name: "BENCH  PRESS",
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.exercises.toArray()).toEqual([existing]);
  });

  it("allows a name that differs from an existing one only by accents", async () => {
    const db = databases.open();
    await db.exercises.add(loadExercise("Cafe walk"));

    const result = await createExercise(db, {
      ...(await benchInput(db)),
      name: "Café walk",
    });

    expect(result.status).toBe("created");
  });

  it.each([
    [
      "load 10.1",
      {
        ...INVALID_BASE,
        measurement: { kind: "load", defaultLoadKg: 10.1, defaultReps: 10 },
      },
    ],
    ["rest 1801", { ...INVALID_BASE, defaultRestSec: 1801 }],
    ["an empty name", { ...INVALID_BASE, name: "   " }],
  ])(
    "throws a ZodError for %s and writes nothing (criterion 14)",
    async (_label, input) => {
      const db = databases.open();

      await expect(
        createExercise(db, input as ExerciseSaveInput),
      ).rejects.toBeInstanceOf(ZodError);
      expect(await db.exercises.count()).toBe(0);
    },
  );

  it("throws a ZodError for no muscle group and writes nothing (exercise-muscle-groups, criterion 1)", async () => {
    const db = databases.open();
    const input = { ...(await benchInput(db)), muscleGroupIds: [] };

    await expect(createExercise(db, input)).rejects.toBeInstanceOf(ZodError);
    expect(await db.exercises.count()).toBe(0);
  });

  it("reports missing-muscle-group for a group deleted beforehand and writes nothing", async () => {
    const db = databases.open();
    const input = await benchInput(db);
    await db.muscleGroups.delete(input.muscleGroupIds[0]);

    expect(await createExercise(db, input)).toEqual({
      status: "missing-muscle-group",
    });
    expect(await db.exercises.count()).toBe(0);
  });

  it("rejects when the database cannot be written and leaves nothing behind", async () => {
    const db = databases.open();
    await db.exercises.count();
    const input = await benchInput(db);
    db.close();

    await expect(createExercise(db, input)).rejects.toThrow();
    await db.open();
    expect(await db.exercises.count()).toBe(0);
  });
});
