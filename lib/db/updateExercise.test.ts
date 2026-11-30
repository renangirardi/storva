import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { Exercise, ExerciseInput } from "@/lib/domain/exercise";
import {
  durationExercise,
  FIXTURE_CREATED_AT,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { updateExercise } from "./updateExercise";

const databases = testDatabaseFactory("storva-update-exercise-test");
const EDITED_AT = new Date("2026-02-02T08:00:00.000Z");

afterEach(() => databases.dispose());

function inputOf(exercise: Exercise): ExerciseInput {
  return {
    name: exercise.name,
    measurement: exercise.measurement,
    defaultRestSec: exercise.defaultRestSec,
  };
}

async function seeded(...exercises: Exercise[]) {
  const db = databases.open(() => EDITED_AT);
  await db.exercises.bulkAdd(exercises);
  return db;
}

describe("updateExercise", () => {
  it("saves new values and keeps the id, createdAt and kind while moving updatedAt forward (criterion 9)", async () => {
    const bench = loadExercise("Bench press");
    const db = await seeded(bench);

    const result = await updateExercise(db, bench.id, {
      name: "Bench Press (flat)",
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 10 },
      defaultRestSec: 120,
    });

    const expected: Exercise = {
      id: bench.id,
      name: "Bench Press (flat)",
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 10 },
      defaultRestSec: 120,
      createdAt: FIXTURE_CREATED_AT,
      updatedAt: EDITED_AT.toISOString(),
    };
    expect(result).toEqual({ status: "updated", exercise: expected });
    expect(await db.exercises.get(bench.id)).toEqual(expected);
  });

  it("updates a duration-based exercise's duration", async () => {
    const running = durationExercise("Running");
    const db = await seeded(running);

    await updateExercise(db, running.id, {
      ...inputOf(running),
      measurement: { kind: "duration", defaultDurationSec: 2400 },
    });

    expect((await db.exercises.get(running.id))?.measurement).toEqual({
      kind: "duration",
      defaultDurationSec: 2400,
    });
  });

  it("accepts the exercise's own name with different casing (criterion 13)", async () => {
    const bench = loadExercise("Bench press");
    const db = await seeded(bench);

    const result = await updateExercise(db, bench.id, {
      ...inputOf(bench),
      name: "Bench Press",
    });

    expect(result.status).toBe("updated");
    expect((await db.exercises.get(bench.id))?.name).toBe("Bench Press");
  });

  it("stores the normalised name (criterion 10)", async () => {
    const bench = loadExercise("Bench press");
    const db = await seeded(bench);

    await updateExercise(db, bench.id, {
      ...inputOf(bench),
      name: "  Incline   press ",
    });

    expect((await db.exercises.get(bench.id))?.name).toBe("Incline press");
  });

  it.each([
    ["load-based", loadExercise("Bench press")],
    ["duration-based", durationExercise("Running")],
  ])(
    "writes nothing when a %s exercise is saved unchanged, so updatedAt stays put",
    async (_label, exercise) => {
      const db = await seeded(exercise);

      const result = await updateExercise(db, exercise.id, inputOf(exercise));

      expect(result).toEqual({ status: "updated", exercise });
      expect(await db.exercises.get(exercise.id)).toEqual(exercise);
    },
  );

  it("writes when only the reps changed", async () => {
    const bench = loadExercise("Bench press", { reps: 10 });
    const db = await seeded(bench);

    await updateExercise(db, bench.id, {
      ...inputOf(bench),
      measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 8 },
    });

    expect(await db.exercises.get(bench.id)).toMatchObject({
      measurement: { defaultReps: 8 },
      updatedAt: EDITED_AT.toISOString(),
    });
  });

  it("refuses to change the kind and writes nothing", async () => {
    const bench = loadExercise("Bench press");
    const db = await seeded(bench);

    const result = await updateExercise(db, bench.id, {
      ...inputOf(bench),
      measurement: { kind: "duration", defaultDurationSec: 60 },
    });

    expect(result).toEqual({ status: "kind-changed" });
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("refuses a name another exercise already has, ignoring case, and writes nothing", async () => {
    const bench = loadExercise("Bench press");
    const squat = loadExercise("Squat");
    const db = await seeded(bench, squat);

    const result = await updateExercise(db, squat.id, {
      ...inputOf(squat),
      name: "BENCH PRESS",
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.exercises.get(squat.id)).toEqual(squat);
  });

  it("reports not-found for an unknown id and writes nothing", async () => {
    const bench = loadExercise("Bench press");
    const db = await seeded(bench);

    const result = await updateExercise(db, "deleted-elsewhere", {
      ...inputOf(bench),
      name: "Other",
    });

    expect(result).toEqual({ status: "not-found" });
    expect(await db.exercises.toArray()).toEqual([bench]);
  });

  it("throws a ZodError for an out-of-range value and writes nothing (criterion 14)", async () => {
    const bench = loadExercise("Bench press");
    const db = await seeded(bench);

    await expect(
      updateExercise(db, bench.id, { ...inputOf(bench), defaultRestSec: -1 }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });
});
