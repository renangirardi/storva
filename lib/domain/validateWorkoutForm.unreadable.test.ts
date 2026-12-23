import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import { formItem } from "@/testing/workoutFixtures";
import {
  firstInvalidWorkoutField,
  refusedSave,
  validateWorkoutForm,
  type WorkoutFormValues,
} from "./validateWorkoutForm";

// Feature: unreadable-exercise-in-workouts, scope items 4 and 5.
const SQUAT = fixtureId();
const BENCH = fixtureId();
const GONE = fixtureId();
const UNREADABLE = "Remove the unreadable exercises before saving.";
const MISSING = "Remove the missing exercises before saving.";
const BOTH = "Remove the missing and unreadable exercises before saving.";

const squat = formItem(SQUAT);
const bench = formItem(BENCH);
const gone = formItem(GONE);
const readableIds = new Set([SQUAT]);
const context = {
  existingWorkouts: [],
  exerciseIds: readableIds,
  unreadableIds: new Set([BENCH]),
};

function refusal(values: WorkoutFormValues) {
  const result = validateWorkoutForm(values, context);
  if (result.ok) {
    throw new Error("Expected the form to be refused.");
  }
  return {
    errors: result.errors,
    target: firstInvalidWorkoutField(result.errors, values, readableIds),
  };
}

describe("validateWorkoutForm with unusable exercises", () => {
  it.each([
    ["unreadable only", [squat, bench], UNREADABLE, bench],
    ["missing only", [squat, gone], MISSING, gone],
    ["unreadable then missing", [squat, bench, gone], BOTH, bench],
    ["missing then unreadable", [squat, gone, bench], BOTH, gone],
  ])("handles %s", (_case, items, message, focused) => {
    const { errors, target } = refusal({ name: "Push day", items });

    expect(errors.exercises).toBe(message);
    expect(target).toEqual({ field: "remove", itemId: focused.id });
  });

  it("still focuses the name first", () => {
    const { errors, target } = refusal({ name: "", items: [bench] });

    expect(errors.name).toBeDefined();
    expect(errors.exercises).toBe(UNREADABLE);
    expect(target).toEqual({ field: "name" });
  });

  it("focuses the unreadable row before a bad Sets value", () => {
    const badSets = formItem(SQUAT, "0");

    const { errors, target } = refusal({
      name: "Push day",
      items: [badSets, bench],
    });

    expect(errors.sets[badSets.id]).toBeDefined();
    expect(target).toEqual({ field: "remove", itemId: bench.id });
  });

  it("asks for an exercise once the unreadable one is removed", () => {
    const { errors, target } = refusal({ name: "Push day", items: [] });

    expect(errors.exercises).toBe("Add at least one exercise.");
    expect(target).toEqual({ field: "add-exercise" });
  });
});

describe("refusedSave", () => {
  const items = [squat, bench, gone];

  it.each([
    ["an unreadable one", [BENCH], [], UNREADABLE, bench],
    ["both kinds", [BENCH], [GONE], BOTH, bench],
    ["both, deleted row first", [GONE], [BENCH], BOTH, bench],
  ])(
    "words and focuses %s as the write found it",
    (_case, unreadableIds, missingIds, message, focused) => {
      const shown = refusedSave(
        { status: "unreadable-exercises", unreadableIds, missingIds },
        items,
      );

      expect(shown).toEqual({
        errors: { exercises: message, sets: {} },
        target: { field: "remove", itemId: focused.id },
      });
    },
  );

  it("keeps the missing message for a deleted exercise", () => {
    expect(
      refusedSave({ status: "missing-exercises", exerciseIds: [GONE] }, items),
    ).toEqual({
      errors: { exercises: MISSING, sets: {} },
      target: { field: "remove", itemId: gone.id },
    });
  });

  it("focuses Add exercise when the refused row is no longer there", () => {
    const shown = refusedSave(
      {
        status: "unreadable-exercises",
        unreadableIds: [BENCH],
        missingIds: [],
      },
      [squat],
    );

    expect(shown?.target).toEqual({ field: "add-exercise" });
  });

  it.each([{ status: "saved" }, { status: "not-found" }] as const)(
    "shows nothing for $status",
    (outcome) => {
      expect(refusedSave(outcome, items)).toBeUndefined();
    },
  );
});
