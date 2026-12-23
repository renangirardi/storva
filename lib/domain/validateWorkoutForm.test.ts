import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import { formItem, storedWorkout } from "@/testing/workoutFixtures";
import {
  createWorkoutFormValues,
  firstInvalidWorkoutField,
  validateWorkoutForm,
  workoutToFormValues,
  type WorkoutFormContext,
  type WorkoutFormValues,
} from "./validateWorkoutForm";
import { WORKOUT_MESSAGES } from "./workout";

const BENCH = fixtureId();
const SQUAT = fixtureId();
const EXERCISE_IDS: ReadonlySet<string> = new Set([BENCH, SQUAT]);
const PUSH_DAY = storedWorkout("Push day", [BENCH]);

function context(
  overrides: Partial<WorkoutFormContext> = {},
): WorkoutFormContext {
  return {
    existingWorkouts: [PUSH_DAY],
    exerciseIds: EXERCISE_IDS,
    unreadableIds: new Set(),
    ...overrides,
  };
}

function values(overrides: Partial<WorkoutFormValues> = {}): WorkoutFormValues {
  return {
    name: "Legs",
    items: [formItem(BENCH), formItem(SQUAT, "4")],
    ...overrides,
  };
}

function errorsOf(form: WorkoutFormValues, ctx = context()) {
  const result = validateWorkoutForm(form, ctx);
  if (result.ok) {
    throw new Error("Expected the form to be invalid");
  }
  return result.errors;
}

describe("createWorkoutFormValues", () => {
  it("starts with an empty name and no exercises", () => {
    expect(createWorkoutFormValues()).toEqual({ name: "", items: [] });
  });
});

describe("workoutToFormValues", () => {
  it("keeps the stored name, item ids and order, with Sets as text", () => {
    const workout = storedWorkout("Push day", [SQUAT, BENCH], {
      plannedSets: [5, 12],
    });

    expect(workoutToFormValues(workout)).toEqual({
      name: "Push day",
      items: [
        { id: workout.items[0].id, exerciseId: SQUAT, plannedSets: "5" },
        { id: workout.items[1].id, exerciseId: BENCH, plannedSets: "12" },
      ],
    });
  });
});

describe("validateWorkoutForm", () => {
  it("returns the normalised input for a valid form", () => {
    const form = values({ name: "  Push   day (heavy) " });

    expect(validateWorkoutForm(form, context())).toEqual({
      ok: true,
      input: {
        name: "Push day (heavy)",
        items: [
          { id: form.items[0].id, exerciseId: BENCH, plannedSets: 3 },
          { id: form.items[1].id, exerciseId: SQUAT, plannedSets: 4 },
        ],
      },
    });
  });

  it.each(["", "   "])("asks for a name when it is %j", (name) => {
    expect(errorsOf(values({ name })).name).toBe(WORKOUT_MESSAGES.nameRequired);
  });

  it("refuses a 61-character name", () => {
    expect(errorsOf(values({ name: "x".repeat(61) })).name).toBe(
      WORKOUT_MESSAGES.nameTooLong,
    );
  });

  it("refuses a pasted 10,000-character name with the length message", () => {
    expect(errorsOf(values({ name: "x".repeat(10_000) })).name).toBe(
      WORKOUT_MESSAGES.nameTooLong,
    );
  });

  it("refuses PUSH DAY when Push day exists", () => {
    expect(errorsOf(values({ name: "PUSH DAY" })).name).toBe(
      WORKOUT_MESSAGES.nameTaken,
    );
  });

  it("accepts renaming Push day to Push Day (criterion 13)", () => {
    const result = validateWorkoutForm(
      values({ name: "Push Day" }),
      context({ currentId: PUSH_DAY.id }),
    );

    expect(result.ok).toBe(true);
  });

  it("asks for at least one exercise", () => {
    expect(errorsOf(values({ items: [] })).exercises).toBe(
      WORKOUT_MESSAGES.itemsRequired,
    );
  });

  it("refuses more than 30 exercises", () => {
    const items = Array.from({ length: 31 }, () => formItem(fixtureId()));
    const exerciseIds = new Set(items.map((item) => item.exerciseId));

    expect(
      errorsOf(values({ items }), context({ exerciseIds })).exercises,
    ).toBe(WORKOUT_MESSAGES.itemsTooMany);
  });

  it("refuses a row whose exercise no longer exists", () => {
    const items = [
      formItem(BENCH),
      formItem("00000000-0000-4000-8000-ffffffffffff"),
    ];

    expect(errorsOf(values({ items })).exercises).toBe(
      WORKOUT_MESSAGES.missingExercises,
    );
  });

  it("puts each invalid Sets message on its own row", () => {
    const empty = formItem(BENCH, "");
    const tooMany = formItem(SQUAT, "21");

    expect(errorsOf(values({ items: [empty, tooMany] })).sets).toEqual({
      [empty.id]: WORKOUT_MESSAGES.setsRequired,
      [tooMany.id]: WORKOUT_MESSAGES.setsRange,
    });
  });

  it.each(["0", "21", "2.5", "abc"])("refuses Sets %j", (text) => {
    const row = formItem(BENCH, text);

    expect(errorsOf(values({ items: [row] })).sets[row.id]).toBe(
      WORKOUT_MESSAGES.setsRange,
    );
  });

  it("reports every invalid part at once", () => {
    const row = formItem(BENCH, "abc");
    const errors = errorsOf(
      values({ name: "", items: [row, formItem("gone-exercise")] }),
    );

    expect(errors).toEqual({
      name: WORKOUT_MESSAGES.nameRequired,
      exercises: WORKOUT_MESSAGES.missingExercises,
      sets: { [row.id]: WORKOUT_MESSAGES.setsRange },
    });
  });

  it("refuses the same exercise twice through the schema", () => {
    const errors = errorsOf(
      values({ items: [formItem(BENCH), formItem(BENCH)] }),
    );

    expect(errors.exercises).toBe(WORKOUT_MESSAGES.duplicateExercise);
  });

  it("accepts a workout named like an exercise (criterion 13)", () => {
    expect(validateWorkoutForm(values({ name: "Squat" }), context()).ok).toBe(
      true,
    );
  });
});

describe("firstInvalidWorkoutField", () => {
  it("is the name first", () => {
    const form = values({ name: "", items: [] });

    expect(
      firstInvalidWorkoutField(errorsOf(form), form, EXERCISE_IDS),
    ).toEqual({ field: "name" });
  });

  it("is Add exercise when there are no exercises", () => {
    const form = values({ items: [] });

    expect(
      firstInvalidWorkoutField(errorsOf(form), form, EXERCISE_IDS),
    ).toEqual({ field: "add-exercise" });
  });

  it("is the first missing row's Remove when exercises are missing", () => {
    const missing = formItem("gone-exercise", "abc");
    const form = values({ items: [formItem(BENCH), missing] });

    expect(
      firstInvalidWorkoutField(errorsOf(form), form, EXERCISE_IDS),
    ).toEqual({ field: "remove", itemId: missing.id });
  });

  it("is the first invalid Sets field top to bottom", () => {
    const first = formItem(BENCH, "0");
    const second = formItem(SQUAT, "");
    const form = values({ items: [first, second] });

    expect(
      firstInvalidWorkoutField(errorsOf(form), form, EXERCISE_IDS),
    ).toEqual({ field: "sets", itemId: first.id });
  });

  it("is undefined with no errors", () => {
    expect(
      firstInvalidWorkoutField({ sets: {} }, values(), EXERCISE_IDS),
    ).toBeUndefined();
  });

  it("follows the rows' on-screen order, not the order the errors were found in", () => {
    // After a failed Save the rows can be reordered; the errors keep the
    // order they were recorded in, but focus must go to the topmost row.
    const top = formItem(BENCH, "0");
    const bottom = formItem(SQUAT, "abc");
    const errors = {
      sets: {
        [bottom.id]: WORKOUT_MESSAGES.setsRange,
        [top.id]: WORKOUT_MESSAGES.setsRange,
      },
    };

    expect(
      firstInvalidWorkoutField(
        errors,
        values({ items: [top, bottom] }),
        EXERCISE_IDS,
      ),
    ).toEqual({ field: "sets", itemId: top.id });
  });

  it("puts the Exercises section before an invalid Sets field", () => {
    const form = values({ items: [formItem(BENCH, "0"), formItem("gone")] });

    expect(
      firstInvalidWorkoutField(errorsOf(form), form, EXERCISE_IDS),
    ).toEqual({ field: "remove", itemId: form.items[1].id });
  });
});

describe("validateWorkoutForm with an imported duplicate name (fix cycle)", () => {
  const twin = storedWorkout("Push day", [SQUAT]);

  it("accepts the unchanged stored name", () => {
    const result = validateWorkoutForm(
      values({ name: " Push  day " }),
      context({ existingWorkouts: [PUSH_DAY, twin], currentId: PUSH_DAY.id }),
    );

    expect(result.ok).toBe(true);
  });

  it("refuses a case-only change that clashes with the other workout", () => {
    expect(
      errorsOf(
        values({ name: "PUSH DAY" }),
        context({ existingWorkouts: [PUSH_DAY, twin], currentId: PUSH_DAY.id }),
      ).name,
    ).toBe(WORKOUT_MESSAGES.nameTaken);
  });

  it("still refuses the exact stored name of another workout on create", () => {
    // No currentId: the unchanged-name shortcut must not apply.
    expect(errorsOf(values({ name: "Push day" })).name).toBe(
      WORKOUT_MESSAGES.nameTaken,
    );
  });

  it("still refuses taking another workout's exact name while editing", () => {
    const legs = storedWorkout("Legs", [SQUAT]);

    expect(
      errorsOf(
        values({ name: "Push day" }),
        context({ existingWorkouts: [PUSH_DAY, legs], currentId: legs.id }),
      ).name,
    ).toBe(WORKOUT_MESSAGES.nameTaken);
  });
});
