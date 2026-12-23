import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedUnreadablePushDay } from "@/testing/unreadableWorkoutFixtures";
import { createWorkout } from "./createWorkout";

// Feature: unreadable-exercise-in-workouts, criterion 4 and scope item 5.
const databases = testDatabaseFactory("storva-create-workout-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

const item = (exerciseId: string) => ({
  id: crypto.randomUUID(),
  exerciseId,
  plannedSets: 3,
});

describe("createWorkout with an unreadable exercise", () => {
  it("writes nothing and names the unreadable and the deleted ids", async () => {
    const db = databases.open();
    const { bench, squat, pushDay } = await seedUnreadablePushDay(db);
    const gone = fixtureId();

    const result = await createWorkout(db, {
      name: "Legs",
      items: [item(squat.id), item(bench.id), item(gone)],
    });

    expect(result).toEqual({
      status: "unreadable-exercises",
      unreadableIds: [bench.id],
      missingIds: [gone],
    });
    expect(await db.workouts.toArray()).toEqual([pushDay]);
  });

  it("reports a duplicate name before the unreadable exercise", async () => {
    const db = databases.open();
    const { bench } = await seedUnreadablePushDay(db);

    const result = await createWorkout(db, {
      name: "Push day",
      items: [item(bench.id)],
    });

    expect(result).toEqual({ status: "duplicate-name" });
  });
});
