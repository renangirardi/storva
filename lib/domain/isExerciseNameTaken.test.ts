import { describe, expect, it } from "vitest";
import { isExerciseNameTaken } from "./isExerciseNameTaken";

const EXISTING = [
  { id: "a", name: "Bench press" },
  { id: "b", name: "Cafe walk" },
];

describe("isExerciseNameTaken", () => {
  it("is true for the same name in different casing and spacing", () => {
    expect(isExerciseNameTaken(EXISTING, "  BENCH   press")).toBe(true);
  });

  it("is false for a new name", () => {
    expect(isExerciseNameTaken(EXISTING, "Squat")).toBe(false);
  });

  it("is false when the library is empty", () => {
    expect(isExerciseNameTaken([], "Squat")).toBe(false);
  });

  it("ignores the exercise being edited, so it is not a duplicate of itself", () => {
    expect(isExerciseNameTaken(EXISTING, "Bench Press", "a")).toBe(false);
  });

  it("still finds a clash with another exercise while editing", () => {
    expect(isExerciseNameTaken(EXISTING, "bench press", "b")).toBe(true);
  });

  it("does not fold accents", () => {
    expect(isExerciseNameTaken(EXISTING, "Café walk")).toBe(false);
  });
});
