import { describe, expect, it } from "vitest";
import { formatSetValue } from "./formatHistoryEntry";
import type { SessionSet } from "./workoutSession";

// session-edit-sets-on-demand criterion 1: the session's read values reuse
// history's formatSetValue, whose output must not change.

function load(loadKg: number, reps: number): SessionSet {
  return { id: "s", kind: "load", loadKg, reps, done: false };
}

function duration(durationSec: number): SessionSet {
  return { id: "s", kind: "duration", durationSec, done: false };
}

describe("formatSetValue (criterion 1)", () => {
  it.each([
    [load(10, 10), "10 kg x 10 reps"],
    [load(15, 1), "15 kg x 1 rep"],
    [load(12.5, 8), "12.5 kg x 8 reps"],
    [load(0, 1), "0 kg x 1 rep"],
    [duration(1800), "30:00"],
    [duration(3900), "1:05:00"],
    [duration(14_400), "4:00:00"],
    [duration(0), "0:00"],
  ])("formats %o as %s", (set, text) => {
    expect(formatSetValue(set)).toBe(text);
  });
});
