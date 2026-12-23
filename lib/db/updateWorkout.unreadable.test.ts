import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedUnreadablePushDay } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { updateWorkout } from "./updateWorkout";

// Feature: unreadable-exercise-in-workouts, criterion 4 and scope item 5.
const databases = testDatabaseFactory("storva-update-workout-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("updateWorkout with an unreadable exercise", () => {
  it.each([
    ["nothing changed", "Push day"],
    ["only the name changed", "Pull day"],
  ])("refuses and writes nothing with %s", async (_case, name) => {
    const db = databases.open();
    const { bench, pushDay } = await seedUnreadablePushDay(db);

    const result = await updateWorkout(db, pushDay.id, {
      name,
      items: pushDay.items,
    });

    expect(result).toEqual({
      status: "unreadable-exercises",
      unreadableIds: [bench.id],
      missingIds: [],
    });
    expect(await db.workouts.toArray()).toEqual([pushDay]);
  });

  it("reports a duplicate name before the unreadable exercise", async () => {
    const db = databases.open();
    const { squat, pushDay } = await seedUnreadablePushDay(db);
    await db.workouts.add(storedWorkout("Legs", [squat.id]));

    const result = await updateWorkout(db, pushDay.id, {
      name: "Legs",
      items: pushDay.items,
    });

    expect(result).toEqual({ status: "duplicate-name" });
  });

  it("saves once the unreadable item is left out", async () => {
    const db = databases.open();
    const { pushDay } = await seedUnreadablePushDay(db);

    const result = await updateWorkout(db, pushDay.id, {
      name: "Push day",
      items: [pushDay.items[1]],
    });

    expect(result.status).toBe("updated");
    expect((await db.workouts.get(pushDay.id))?.items).toEqual([
      pushDay.items[1],
    ]);
  });
});
