import { afterEach, describe, expect, it } from "vitest";
import { exerciseSchema } from "@/lib/domain/exercise";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { SAME_DAY, seedPushDaySession } from "@/testing/sessionFixtures";
import { deleteMuscleGroup } from "./deleteMuscleGroup";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { findMuscleGroupExerciseNames } from "./findMuscleGroupExerciseNames";

const databases = testDatabaseFactory("storva-exercise-muscle-groups-test");

afterEach(() => databases.dispose());

describe("deleteMuscleGroup with exercises (exercise-muscle-groups, criterion 5)", () => {
  it("reports in-use with the exercise names A-Z and deletes nothing", async () => {
    const db = databases.open();
    const triceps = await seededGroupId(db, "Tríceps");
    await db.exercises.bulkAdd([
      loadExercise("Dips", { muscleGroupIds: [triceps] }),
      loadExercise("Bench press", { muscleGroupIds: [triceps] }),
      loadExercise("Squat"),
    ]);

    expect(await deleteMuscleGroup(db, triceps)).toEqual({
      status: "in-use",
      exerciseNames: ["Bench press", "Dips"],
    });
    expect(await db.muscleGroups.get(triceps)).toBeDefined();
  });

  it("deletes a group once no exercise uses it", async () => {
    const db = databases.open();
    const triceps = await seededGroupId(db, "Tríceps");
    const bench = loadExercise("Bench press", { muscleGroupIds: [triceps] });
    await db.exercises.add(bench);
    await db.exercises.delete(bench.id);

    expect(await deleteMuscleGroup(db, triceps)).toEqual({ status: "deleted" });
  });

  it("ignores a malformed or dangling muscleGroupIds", async () => {
    const db = databases.open();
    const peito = await seededGroupId(db);
    await db.exercises.bulkAdd([
      { ...loadExercise("Odd"), muscleGroupIds: "Peito" } as never,
      loadExercise("Dangling", {
        muscleGroupIds: ["00000000-0000-4000-8000-0000000000ff"],
      }),
    ]);

    expect(await findMuscleGroupExerciseNames(db, peito)).toEqual([]);
    expect(await deleteMuscleGroup(db, peito)).toEqual({ status: "deleted" });
  });

  it("is not blocked by a finished session holding an exercise", async () => {
    const db = databases.open();
    const peito = await seededGroupId(db);
    const { session } = await seedPushDaySession(db);
    await finishWorkoutSession(db, session.id, SAME_DAY);

    expect(await deleteMuscleGroup(db, peito)).toEqual({ status: "deleted" });
  });
});

describe("the finish write-back and the database version", () => {
  it("leaves muscleGroupIds alone, and an exercise without it stays valid", async () => {
    const db = databases.open();
    const peito = await seededGroupId(db);
    const { session, bench, running } = await seedPushDaySession(db);
    await db.exercises.update(bench.id, { muscleGroupIds: [peito] });

    await finishWorkoutSession(db, session.id, SAME_DAY);

    const storedBench = await db.exercises.get(bench.id);
    const storedRunning = await db.exercises.get(running.id);
    expect(storedBench?.muscleGroupIds).toEqual([peito]);
    expect(storedRunning).not.toHaveProperty("muscleGroupIds");
    expect(exerciseSchema.safeParse(storedBench).success).toBe(true);
    expect(exerciseSchema.safeParse(storedRunning).success).toBe(true);
  });

  it("stays at version 2", async () => {
    const db = databases.open();
    await db.open();

    expect(db.verno).toBe(2);
  });
});
