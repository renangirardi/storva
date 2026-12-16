import { describe, expect, it } from "vitest";
import {
  formatRestClock,
  remainingRestSeconds,
  restEndsAt,
  restIdleState,
} from "./restTimer";

// rest-timer-countdown, criterion 1: the rules.
const entry = (id: string, restSec: number, done: boolean) => ({
  exerciseId: id,
  exerciseName: `Name ${id}`,
  restSec,
  done,
});

describe("restEndsAt and remainingRestSeconds", () => {
  const endsAt = restEndsAt(1_000_000, 90);

  it("ends restSec seconds after now", () => {
    expect(endsAt).toBe(1_090_000);
  });

  it.each([
    [1_000_000, 90],
    [1_000_001, 90],
    [1_001_000, 89],
    [1_089_999, 1],
    [1_090_000, 0],
    [2_000_000, 0],
    [0, 90],
  ])("shows %i as %i seconds", (now, seconds) => {
    expect(remainingRestSeconds(endsAt, now, 90)).toBe(seconds);
  });
});

describe("formatRestClock", () => {
  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [45, "0:45"],
    [90, "1:30"],
    [600, "10:00"],
    [1800, "30:00"],
  ])("formats %i as %s", (seconds, text) => {
    expect(formatRestClock(seconds)).toBe(text);
  });
});

describe("restIdleState", () => {
  it("is ready for the first undone entry", () => {
    expect(
      restIdleState([entry("a", 90, false), entry("b", 60, false)]),
    ).toEqual({
      kind: "ready",
      exerciseId: "a",
      exerciseName: "Name a",
      restSec: 90,
    });
  });

  it("moves on when the first entry is done", () => {
    expect(
      restIdleState([entry("a", 90, true), entry("b", 60, false)]),
    ).toEqual({
      kind: "ready",
      exerciseId: "b",
      exerciseName: "Name b",
      restSec: 60,
    });
  });

  it("is no-rest when the current rest is 0", () => {
    expect(restIdleState([entry("a", 0, false)])).toEqual({
      kind: "no-rest",
      exerciseId: "a",
      exerciseName: "Name a",
    });
  });

  it("is all-done with every entry done or none", () => {
    expect(restIdleState([entry("a", 90, true)])).toEqual({ kind: "all-done" });
    expect(restIdleState([])).toEqual({ kind: "all-done" });
  });

  it("changes no input", () => {
    const input = [entry("a", 90, false)];
    const copy = structuredClone(input);
    restIdleState(input);
    expect(input).toEqual(copy);
  });
});
