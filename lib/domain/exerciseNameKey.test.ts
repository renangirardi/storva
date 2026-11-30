import { describe, expect, it } from "vitest";
import { exerciseNameKey } from "./exerciseNameKey";

describe("exerciseNameKey", () => {
  it("folds case", () => {
    expect(exerciseNameKey("BENCH Press")).toBe("bench press");
  });

  it("folds leading, trailing and repeated whitespace", () => {
    expect(exerciseNameKey("  Bench   press ")).toBe("bench press");
  });

  it("keeps accents, so Cafe and Café get different keys", () => {
    expect(exerciseNameKey("Café walk")).not.toBe(exerciseNameKey("Cafe walk"));
  });

  it("gives a whitespace-only name the empty key", () => {
    expect(exerciseNameKey("   ")).toBe("");
  });
});
