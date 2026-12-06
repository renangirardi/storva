import { describe, expect, it } from "vitest";
import type { SessionEdit } from "./applySessionEdit";
import {
  isExerciseDone,
  scrollTriggerExerciseId,
  sessionScrollTarget,
} from "./sessionScrollTarget";

// docs/features/session-scroll-to-next-exercise.md, Scope items 1 and 3.
const entry = (exerciseId: string, done = false) => ({ exerciseId, done });

/** Bench press current, Running and Rowing not done. */
const FRESH = [entry("bench"), entry("running"), entry("rowing")];

describe("scrollTriggerExerciseId", () => {
  it("returns the current exercise for Mark exercise done on it", () => {
    const edit: SessionEdit = {
      type: "exercise-done",
      exerciseId: "bench",
      done: true,
    };

    expect(scrollTriggerExerciseId(edit, FRESH)).toBe("bench");
  });

  it("returns the current exercise for a set checked on it", () => {
    const edit: SessionEdit = {
      type: "set-done",
      exerciseId: "bench",
      setId: "s1",
      done: true,
    };

    expect(scrollTriggerExerciseId(edit, FRESH)).toBe("bench");
  });

  it("returns null for an exercise that is not the current one (assumption 4)", () => {
    const edit: SessionEdit = {
      type: "exercise-done",
      exerciseId: "running",
      done: true,
    };

    expect(scrollTriggerExerciseId(edit, FRESH)).toBeNull();
  });

  it("returns null for a set checked on an exercise already done (edge case)", () => {
    const exercises = [entry("bench", true), entry("running")];
    const edit: SessionEdit = {
      type: "set-done",
      exerciseId: "bench",
      setId: "s1",
      done: true,
    };

    expect(scrollTriggerExerciseId(edit, exercises)).toBeNull();
  });

  it.each<[string, SessionEdit]>([
    [
      "Mark exercise not done",
      { type: "exercise-done", exerciseId: "bench", done: false },
    ],
    [
      "an unchecked set",
      { type: "set-done", exerciseId: "bench", setId: "s1", done: false },
    ],
    ["Add set", { type: "add-set", exerciseId: "bench" }],
    ["Remove last set", { type: "remove-last-set", exerciseId: "bench" }],
    ["a typed rest", { type: "rest", exerciseId: "bench", restSec: 60 }],
    [
      "a typed load",
      { type: "load", exerciseId: "bench", setId: "s1", loadKg: 20 },
    ],
  ])("returns null for %s on the current exercise", (_label, edit) => {
    expect(scrollTriggerExerciseId(edit, FRESH)).toBeNull();
  });

  it("returns null when every exercise is already done", () => {
    const edit: SessionEdit = {
      type: "exercise-done",
      exerciseId: "bench",
      done: true,
    };

    expect(scrollTriggerExerciseId(edit, [entry("bench", true)])).toBeNull();
  });

  it("returns null for a session with no exercises (boundary)", () => {
    const edit: SessionEdit = {
      type: "exercise-done",
      exerciseId: "bench",
      done: true,
    };

    expect(scrollTriggerExerciseId(edit, [])).toBeNull();
  });
});

describe("isExerciseDone", () => {
  it("is true for a present exercise with its done flag set", () => {
    expect(isExerciseDone([entry("bench", true)], "bench")).toBe(true);
  });

  it("is false for a present exercise not done", () => {
    expect(isExerciseDone([entry("bench", true), entry("run")], "run")).toBe(
      false,
    );
  });

  it("is false for an exercise no longer in the session", () => {
    expect(isExerciseDone([entry("bench", true)], "gone")).toBe(false);
    expect(isExerciseDone([], "bench")).toBe(false);
  });
});

describe("sessionScrollTarget", () => {
  it("is the first exercise not done, skipping a later one already done (criterion 5)", () => {
    const exercises = [
      entry("bench", true),
      entry("running", true),
      entry("rowing"),
    ];

    expect(sessionScrollTarget(exercises)).toEqual({
      kind: "exercise",
      exerciseId: "rowing",
    });
  });

  it("goes back to an earlier exercise not done", () => {
    const exercises = [entry("bench"), entry("running", true)];

    expect(sessionScrollTarget(exercises)).toEqual({
      kind: "exercise",
      exerciseId: "bench",
    });
  });

  it("is Finish workout when every exercise is done (criterion 6)", () => {
    const exercises = [entry("bench", true), entry("running", true)];

    expect(sessionScrollTarget(exercises)).toEqual({ kind: "finish" });
  });

  it("is Finish workout for a session with no exercises (boundary)", () => {
    expect(sessionScrollTarget([])).toEqual({ kind: "finish" });
  });
});
