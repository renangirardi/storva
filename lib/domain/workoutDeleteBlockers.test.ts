import { describe, expect, it } from "vitest";
import {
  deleteWorkoutConfirmationMessage,
  isInProgressSessionOf,
} from "./workoutDeleteBlockers";

describe("isInProgressSessionOf", () => {
  it("is true for an in-progress session of this workout", () => {
    expect(
      isInProgressSessionOf({ status: "in-progress", workoutId: "w1" }, "w1"),
    ).toBe(true);
  });

  it("is false for a finished session of this workout", () => {
    expect(
      isInProgressSessionOf({ status: "finished", workoutId: "w1" }, "w1"),
    ).toBe(false);
  });

  it("is false for an in-progress session of another workout", () => {
    expect(
      isInProgressSessionOf({ status: "in-progress", workoutId: "w2" }, "w1"),
    ).toBe(false);
  });

  it("is false for a record without workoutId", () => {
    expect(isInProgressSessionOf({ status: "in-progress" }, "w1")).toBe(false);
  });

  it("is false for a record without status", () => {
    expect(isInProgressSessionOf({ workoutId: "w1" }, "w1")).toBe(false);
  });
});

describe("deleteWorkoutConfirmationMessage", () => {
  it("names the workout and says history stays (scope item 7)", () => {
    expect(deleteWorkoutConfirmationMessage("Push day")).toBe(
      'Delete "Push day"? This can\'t be undone. Past sessions of this workout stay in your history.',
    );
  });
});
