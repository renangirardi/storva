import { afterEach, describe, expect, it } from "vitest";
import { describeDeleteBlockers } from "@/lib/domain/exerciseDeleteBlockers";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { createWorkout } from "./createWorkout";
import { deleteExercise } from "./deleteExercise";
import { updateWorkout } from "./updateWorkout";

// Criterion 18: the records this feature writes are exactly what
// exercise-management's delete check reads (`name`, `items[].exerciseId`).
const databases = testDatabaseFactory("storva-workout-exercise-contract-test");

afterEach(() => databases.dispose());

describe("workouts and exercise delete (criterion 18)", () => {
  it("blocks deleting an exercise a saved workout uses, then allows it once removed", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    const squat = loadExercise("Squat");
    await db.exercises.bulkAdd([bench, squat]);
    const benchItem = {
      id: crypto.randomUUID(),
      exerciseId: bench.id,
      plannedSets: 3,
    };
    const squatItem = {
      id: crypto.randomUUID(),
      exerciseId: squat.id,
      plannedSets: 4,
    };
    const created = await createWorkout(db, {
      name: "  Push   day ",
      items: [benchItem, squatItem],
    });
    if (created.status !== "created") {
      throw new Error("Expected the workout to be created");
    }

    const blocked = await deleteExercise(db, bench.id);

    expect(blocked.status).toBe("blocked");
    expect(
      blocked.status === "blocked" && describeDeleteBlockers(blocked.blockers),
    ).toEqual([
      "This exercise is used by these workouts: Push day. Remove it from them first.",
    ]);

    await updateWorkout(db, created.workout.id, {
      name: "Push day",
      items: [squatItem],
    });

    expect(await deleteExercise(db, bench.id)).toEqual({ status: "deleted" });
  });

  it("names every saved workout using the exercise, A-Z, as last saved", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    const item = () => ({
      id: crypto.randomUUID(),
      exerciseId: bench.id,
      plannedSets: 3,
    });
    const pushDay = await createWorkout(db, {
      name: "Push day",
      items: [item()],
    });
    await createWorkout(db, { name: "full body", items: [item()] });
    if (pushDay.status !== "created") {
      throw new Error("Expected the workout to be created");
    }
    await updateWorkout(db, pushDay.workout.id, {
      name: "  Upper   body ",
      items: pushDay.workout.items,
    });

    const blocked = await deleteExercise(db, bench.id);

    expect(
      blocked.status === "blocked" && describeDeleteBlockers(blocked.blockers),
    ).toEqual([
      "This exercise is used by these workouts: full body, Upper body. Remove it from them first.",
    ]);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });
});
