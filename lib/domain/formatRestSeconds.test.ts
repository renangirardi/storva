import { describe, expect, it } from "vitest";
import { formatRestSeconds } from "./formatRestSeconds";

describe("formatRestSeconds", () => {
  it.each([
    [0, "rest 0s"],
    [90, "rest 90s"],
    [1800, "rest 1800s"],
  ])("formats %d as %j, never converting to minutes", (seconds, text) => {
    expect(formatRestSeconds(seconds)).toBe(text);
  });
});
