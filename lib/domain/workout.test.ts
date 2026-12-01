import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import {
  WORKOUT_MESSAGES,
  workoutInputSchema,
  workoutSchema,
  type Workout,
} from "./workout";

function workoutWithItems(count: number): Workout {
  return storedWorkout(
    "Push day",
    Array.from({ length: count }, () => fixtureId()),
  );
}

function firstMessage(value: unknown): string | undefined {
  const result = workoutSchema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe("workoutSchema (criterion 15)", () => {
  it("accepts a valid stored workout", () => {
    const workout = workoutWithItems(2);

    expect(workoutSchema.parse(workout)).toEqual(workout);
  });

  it("rejects a workout with no items", () => {
    expect(firstMessage(workoutWithItems(0))).toBe(
      WORKOUT_MESSAGES.itemsRequired,
    );
  });

  it("accepts 30 items", () => {
    expect(workoutSchema.safeParse(workoutWithItems(30)).success).toBe(true);
  });

  it("rejects 31 items", () => {
    expect(firstMessage(workoutWithItems(31))).toBe(
      WORKOUT_MESSAGES.itemsTooMany,
    );
  });

  it("rejects the same exerciseId twice", () => {
    const exerciseId = fixtureId();

    expect(firstMessage(storedWorkout("Legs", [exerciseId, exerciseId]))).toBe(
      WORKOUT_MESSAGES.duplicateExercise,
    );
  });

  it.each([
    ["item id", { id: "not-a-uuid" }],
    ["exerciseId", { exerciseId: "not-a-uuid" }],
  ])("rejects a non-UUID %s", (_label, override) => {
    const workout = workoutWithItems(1);
    const item = { ...workout.items[0], ...override };

    expect(workoutSchema.safeParse({ ...workout, items: [item] }).success).toBe(
      false,
    );
  });

  it("rejects an item with plannedSets missing", () => {
    const workout = workoutWithItems(1);
    const { id, exerciseId } = workout.items[0];

    expect(firstMessage({ ...workout, items: [{ id, exerciseId }] })).toBe(
      WORKOUT_MESSAGES.setsRange,
    );
  });

  it.each([0, 21, 2.5, Number.NaN])("rejects plannedSets %s", (plannedSets) => {
    const workout = workoutWithItems(1);

    expect(
      firstMessage({
        ...workout,
        items: [{ ...workout.items[0], plannedSets }],
      }),
    ).toBe(WORKOUT_MESSAGES.setsRange);
  });

  it.each([1, 20])("accepts plannedSets %s", (plannedSets) => {
    const workout = storedWorkout("Legs", [fixtureId()], {
      plannedSets: [plannedSets],
    });

    expect(workoutSchema.safeParse(workout).success).toBe(true);
  });

  it("rejects a name over 60 characters", () => {
    expect(firstMessage({ ...workoutWithItems(1), name: "x".repeat(61) })).toBe(
      WORKOUT_MESSAGES.nameTooLong,
    );
  });

  it("accepts a name of exactly 60 characters", () => {
    const workout = { ...workoutWithItems(1), name: "x".repeat(60) };

    expect(workoutSchema.safeParse(workout).success).toBe(true);
  });

  it("rejects a non-UUID workout id", () => {
    expect(
      workoutSchema.safeParse({ ...workoutWithItems(1), id: "w1" }).success,
    ).toBe(false);
  });

  it("rejects a non-ISO createdAt", () => {
    expect(
      workoutSchema.safeParse({
        ...workoutWithItems(1),
        createdAt: "yesterday",
      }).success,
    ).toBe(false);
  });

  it("drops item fields other than id, exerciseId and plannedSets", () => {
    const workout = workoutWithItems(1);
    const item = { ...workout.items[0], reps: 10 };

    expect(workoutSchema.parse({ ...workout, items: [item] }).items[0]).toEqual(
      workout.items[0],
    );
  });
});

describe("workoutInputSchema", () => {
  it("normalises the name", () => {
    const { items } = workoutWithItems(1);

    expect(
      workoutInputSchema.parse({ name: "  Push   day ", items }).name,
    ).toBe("Push day");
  });

  it("refuses a whitespace-only name", () => {
    const { items } = workoutWithItems(1);
    const result = workoutInputSchema.safeParse({ name: "   ", items });

    expect(result.success ? undefined : result.error.issues[0]?.message).toBe(
      WORKOUT_MESSAGES.nameRequired,
    );
  });
});
