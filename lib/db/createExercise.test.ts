import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { ExerciseInput } from "@/lib/domain/exercise";
import {
  loadExercise,
  testDatabaseFactory,
  UUID_PATTERN,
} from "@/testing/exerciseFixtures";
import { createExercise } from "./createExercise";

const databases = testDatabaseFactory("storva-create-exercise-test");
const NOW = new Date("2026-03-04T05:06:07.000Z");
const FIXED_ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const BENCH_INPUT: ExerciseInput = {
  name: "Bench press",
  measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
  defaultRestSec: 90,
};

const RUNNING_INPUT: ExerciseInput = {
  name: "Running",
  measurement: { kind: "duration", defaultDurationSec: 1800 },
  defaultRestSec: 60,
};

afterEach(() => databases.dispose());

describe("createExercise", () => {
  it("stores a load-based exercise in the architecture 4.3 shape (criterion 5)", async () => {
    const db = databases.open(() => NOW);

    await createExercise(db, BENCH_INPUT, { generateId: () => FIXED_ID });

    expect(await db.exercises.toArray()).toEqual([
      {
        id: FIXED_ID,
        name: "Bench press",
        measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
        defaultRestSec: 90,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    ]);
  });

  it("stores a duration-based exercise with no load or reps field (criterion 6)", async () => {
    const db = databases.open(() => NOW);

    const result = await createExercise(db, RUNNING_INPUT, {
      generateId: () => FIXED_ID,
    });

    expect(result).toEqual({
      status: "created",
      exercise: {
        id: FIXED_ID,
        name: "Running",
        measurement: { kind: "duration", defaultDurationSec: 1800 },
        defaultRestSec: 60,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    });
  });

  it("gives a new exercise a UUID id by default", async () => {
    const db = databases.open();

    const result = await createExercise(db, BENCH_INPUT);

    expect(result.status === "created" && result.exercise.id).toMatch(
      UUID_PATTERN,
    );
  });

  it("drops a stray load field from a duration-based input", async () => {
    const db = databases.open();
    const withStrayFields = {
      ...RUNNING_INPUT,
      measurement: {
        kind: "duration",
        defaultDurationSec: 1800,
        defaultLoadKg: 10,
        defaultReps: 10,
      },
    } as ExerciseInput;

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
      { ...BENCH_INPUT, name: "  Bench   press  " },
      { generateId: () => FIXED_ID },
    );

    expect((await db.exercises.get(FIXED_ID))?.name).toBe("Bench press");
  });

  it("stores markup in a name as typed", async () => {
    const db = databases.open();

    await createExercise(
      db,
      { ...BENCH_INPUT, name: "<b>Squat</b>" },
      { generateId: () => FIXED_ID },
    );

    expect((await db.exercises.get(FIXED_ID))?.name).toBe("<b>Squat</b>");
  });

  it("refuses a name already taken ignoring case and writes nothing", async () => {
    const db = databases.open();
    const existing = loadExercise("Bench press");
    await db.exercises.add(existing);

    const result = await createExercise(db, {
      ...BENCH_INPUT,
      name: "BENCH  PRESS",
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.exercises.toArray()).toEqual([existing]);
  });

  it("allows a name that differs from an existing one only by accents", async () => {
    const db = databases.open();
    await db.exercises.add(loadExercise("Cafe walk"));

    const result = await createExercise(db, {
      ...BENCH_INPUT,
      name: "Café walk",
    });

    expect(result.status).toBe("created");
  });

  it.each([
    [
      "load 10.1",
      {
        ...BENCH_INPUT,
        measurement: { kind: "load", defaultLoadKg: 10.1, defaultReps: 10 },
      },
    ],
    ["rest 1801", { ...BENCH_INPUT, defaultRestSec: 1801 }],
    ["an empty name", { ...BENCH_INPUT, name: "   " }],
  ])(
    "throws a ZodError for %s and writes nothing (criterion 14)",
    async (_label, input) => {
      const db = databases.open();

      await expect(
        createExercise(db, input as ExerciseInput),
      ).rejects.toBeInstanceOf(ZodError);
      expect(await db.exercises.count()).toBe(0);
    },
  );

  it("rejects when the database cannot be written and leaves nothing behind", async () => {
    const db = databases.open();
    await db.exercises.count();
    db.close();

    await expect(createExercise(db, BENCH_INPUT)).rejects.toThrow();
    await db.open();
    expect(await db.exercises.count()).toBe(0);
  });
});
