import { describe, expect, it } from "vitest";
import { NO_DELETE_BLOCKERS } from "@/testing/exerciseFixtures";
import {
  deleteConfirmationMessage,
  describeDeleteBlockers,
  isDeleteBlocked,
  sortWorkoutNames,
  workoutNameOf,
  workoutUsesExercise,
} from "./exerciseDeleteBlockers";

function workoutMessage(names: string): string {
  return `This exercise is used by these workouts: ${names}. Remove it from them first.`;
}

const IN_PROGRESS_MESSAGE =
  "This exercise is part of the workout in progress. Finish or discard that workout first.";

describe("isDeleteBlocked", () => {
  it("is false with no blockers", () => {
    expect(isDeleteBlocked(NO_DELETE_BLOCKERS)).toBe(false);
  });

  it("is true when a workout uses the exercise", () => {
    expect(
      isDeleteBlocked({ workoutNames: ["Push day"], inProgressSession: false }),
    ).toBe(true);
  });

  it("is true when the in-progress session uses the exercise", () => {
    expect(isDeleteBlocked({ workoutNames: [], inProgressSession: true })).toBe(
      true,
    );
  });
});

describe("workoutUsesExercise", () => {
  it("is true when an item has the exercise's id", () => {
    expect(
      workoutUsesExercise(
        { items: [{ exerciseId: "x" }, { exerciseId: "bench" }] },
        "bench",
      ),
    ).toBe(true);
  });

  it("is false when no item has the exercise's id", () => {
    expect(workoutUsesExercise({ items: [{ exerciseId: "x" }] }, "bench")).toBe(
      false,
    );
  });

  it.each([
    ["no items field", {}],
    ["items that is not an array", { items: "bench" }],
    ["items that are not objects", { items: [null, "bench", 3] }],
  ])("is false for a workout with %s", (_label, workout) => {
    expect(workoutUsesExercise(workout, "bench")).toBe(false);
  });
});

describe("workoutNameOf", () => {
  it("returns the workout's name", () => {
    expect(workoutNameOf({ name: "Push day" })).toBe("Push day");
  });

  it.each([
    ["no name", {}],
    ["a non-string name", { name: 42 }],
  ])("returns an empty string for a workout with %s", (_label, workout) => {
    expect(workoutNameOf(workout)).toBe("");
  });
});

describe("sortWorkoutNames", () => {
  it("sorts A-Z ignoring case without changing the input", () => {
    const names = ["Pull day", "legs", "Push day"];

    expect(sortWorkoutNames(names)).toEqual(["legs", "Pull day", "Push day"]);
    expect(names).toEqual(["Pull day", "legs", "Push day"]);
  });
});

describe("describeDeleteBlockers", () => {
  it("has no message when nothing blocks", () => {
    expect(describeDeleteBlockers(NO_DELETE_BLOCKERS)).toEqual([]);
  });

  it("names the workouts in the order given (criterion 16)", () => {
    expect(
      describeDeleteBlockers({
        workoutNames: ["Legs", "Push day"],
        inProgressSession: false,
      }),
    ).toEqual([workoutMessage("Legs, Push day")]);
  });

  it("explains the in-progress session (criterion 17)", () => {
    expect(
      describeDeleteBlockers({ workoutNames: [], inProgressSession: true }),
    ).toEqual([IN_PROGRESS_MESSAGE]);
  });

  it("shows both lines, workouts first, when both apply", () => {
    expect(
      describeDeleteBlockers({
        workoutNames: ["Push day"],
        inProgressSession: true,
      }),
    ).toEqual([workoutMessage("Push day"), IN_PROGRESS_MESSAGE]);
  });
});

describe("deleteConfirmationMessage", () => {
  it("quotes the exercise name in the confirmation text (criterion 15)", () => {
    expect(deleteConfirmationMessage("Bench press")).toBe(
      `Delete "Bench press"? This can't be undone. Past workouts in your history keep showing it.`,
    );
  });
});
