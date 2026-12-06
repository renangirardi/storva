import { describe, expect, it } from "vitest";
import { formatRestSeconds, formatSessionRest } from "./formatRestSeconds";

// session-edit-rest-on-demand criterion 1: a section's read-only rest line.

describe("formatSessionRest", () => {
  it.each([
    [0, "Rest 0s"],
    [90, "Rest 90s"],
    [1800, "Rest 1800s"],
  ])("formats %d as %j, never converting to minutes", (seconds, text) => {
    expect(formatSessionRest(seconds)).toBe(text);
  });

  it("leaves formatRestSeconds's lower-case history text unchanged", () => {
    expect(formatRestSeconds(90)).toBe("rest 90s");
  });
});
