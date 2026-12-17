import { describe, expect, it } from "vitest";
import {
  formatRestClock,
  isRestOverStale,
  remainingRestSeconds,
  restEndsAt,
  restIdleExerciseId,
  restIdleState,
  REST_IDLE,
  startRest,
  tickRest,
  type RestTimerState,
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
      restSec: 90,
    });
  });

  it("moves on when the first entry is done", () => {
    expect(
      restIdleState([entry("a", 90, true), entry("b", 60, false)]),
    ).toEqual({
      kind: "ready",
      exerciseId: "b",
      restSec: 60,
    });
  });

  it("is no-rest when the current rest is 0", () => {
    expect(restIdleState([entry("a", 0, false)])).toEqual({
      kind: "no-rest",
      exerciseId: "a",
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

describe("restTimer boundaries", () => {
  it("formats the minute edges 59, 60 and 61 seconds", () => {
    expect([59, 60, 61].map(formatRestClock)).toEqual(["0:59", "1:00", "1:01"]);
  });

  it("shows the full 1800 s rest at the start and none past the end", () => {
    const endsAt = restEndsAt(0, 1800);
    expect(remainingRestSeconds(endsAt, 0, 1800)).toBe(1800);
    expect(remainingRestSeconds(endsAt, -5_000_000, 1800)).toBe(1800);
    expect(remainingRestSeconds(endsAt, 1_800_000, 1800)).toBe(0);
  });

  it("has nothing to count for a rest of 0", () => {
    expect(remainingRestSeconds(restEndsAt(5, 0), 5, 0)).toBe(0);
  });

  it("takes the first undone entry even when an earlier one is done out of order", () => {
    const state = restIdleState([
      entry("a", 30, true),
      entry("b", 0, false),
      entry("c", 60, false),
    ]);
    expect(state).toEqual({
      kind: "no-rest",
      exerciseId: "b",
    });
  });

  it("names the current exercise id, or null when every entry is done", () => {
    expect(restIdleExerciseId(restIdleState([entry("a", 9, false)]))).toBe("a");
    expect(restIdleExerciseId(restIdleState([entry("a", 0, false)]))).toBe("a");
    expect(restIdleExerciseId({ kind: "all-done" })).toBeNull();
  });
});

describe("rest transitions", () => {
  const ready = restIdleState([entry("a", 90, false)]);
  const running = startRest(ready, 1000);

  it("starts a run only when the current exercise has a rest", () => {
    expect(running).toEqual({
      phase: "running",
      endsAt: 91_000,
      restSec: 90,
    });
    expect(startRest(restIdleState([entry("a", 0, false)]), 0)).toBe(REST_IDLE);
    expect(startRest({ kind: "all-done" }, 0)).toBe(REST_IDLE);
  });

  it("keeps the run while time is left and ends it at zero, recording the current exercise", () => {
    expect(tickRest(running, 90_999, "a")).toBe(running);
    expect(tickRest(running, 91_000, "b")).toEqual({
      phase: "over",
      currentId: "b",
    });
  });

  it("leaves idle and over states unchanged on a tick", () => {
    const over: RestTimerState = {
      phase: "over",
      currentId: "a",
    };
    expect(tickRest(REST_IDLE, 0, "a")).toBe(REST_IDLE);
    expect(tickRest(over, 0, "a")).toBe(over);
  });

  it("clears rest over only when the current exercise changes", () => {
    const over = tickRest(running, 91_000, "a");
    expect(isRestOverStale(over, "a")).toBe(false);
    expect(isRestOverStale(over, "b")).toBe(true);
    expect(isRestOverStale(over, null)).toBe(true);
    expect(isRestOverStale(running, "b")).toBe(false);
    expect(isRestOverStale(REST_IDLE, "b")).toBe(false);
  });

  it("keeps rest over while every exercise is done (currentId null)", () => {
    const over = tickRest(running, 91_000, null);
    expect(over).toEqual({ phase: "over", currentId: null });
    expect(isRestOverStale(over, null)).toBe(false);
    expect(isRestOverStale(over, "a")).toBe(true);
  });
});
