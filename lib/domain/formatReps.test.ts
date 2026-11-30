import { describe, expect, it } from "vitest";
import { formatReps } from "./formatReps";

describe("formatReps", () => {
  it("uses the singular for 1 rep", () => {
    expect(formatReps(1)).toBe("1 rep");
  });

  it.each([
    [2, "2 reps"],
    [10, "10 reps"],
    [100, "100 reps"],
  ])("uses the plural for %d", (reps, text) => {
    expect(formatReps(reps)).toBe(text);
  });
});
