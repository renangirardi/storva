import { describe, expect, it } from "vitest";
import { sortExercisesByName } from "./sortExercisesByName";

describe("sortExercisesByName", () => {
  it("sorts A-Z case-insensitively (criterion 3)", () => {
    const sorted = sortExercisesByName([
      { name: "bench press" },
      { name: "Squat" },
      { name: "Running" },
    ]);

    expect(sorted.map((exercise) => exercise.name)).toEqual([
      "bench press",
      "Running",
      "Squat",
    ]);
  });

  it("returns a new array and leaves the input order unchanged", () => {
    const input = [{ name: "B" }, { name: "A" }];

    const sorted = sortExercisesByName(input);

    expect(sorted).not.toBe(input);
    expect(input.map((exercise) => exercise.name)).toEqual(["B", "A"]);
  });

  it("returns an empty array for no exercises", () => {
    expect(sortExercisesByName([])).toEqual([]);
  });
});
