import { describe, expect, it } from "vitest";
import { compareNames } from "./compareNames";

describe("compareNames", () => {
  it("orders A-Z ignoring case", () => {
    expect(["Squat", "bench press", "Running"].sort(compareNames)).toEqual([
      "bench press",
      "Running",
      "Squat",
    ]);
  });

  it("is zero only for identical text", () => {
    expect(compareNames("Squat", "Squat")).toBe(0);
  });

  it("breaks a case-only tie by the exact text, so the order is stable", () => {
    const forward = compareNames("squat", "Squat");

    expect(forward).not.toBe(0);
    expect(Math.sign(compareNames("Squat", "squat"))).toBe(-Math.sign(forward));
  });

  it("sorts an empty name first", () => {
    expect(compareNames("", "A")).toBeLessThan(0);
  });
});
