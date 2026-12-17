import { describe, expect, it } from "vitest";
import {
  REST_IDLE,
  shouldHoldWakeLock,
  wakeLockNotice,
  type RestTimerState,
} from "./restTimer";

// rest-timer-wake-lock, criterion 1: the pure rules.

const running: RestTimerState = {
  phase: "running",
  endsAt: 1_090_000,
  restSec: 90,
  exerciseId: "bench",
  exerciseName: "Bench press",
};
const over: RestTimerState = {
  phase: "over",
  exerciseId: "bench",
  exerciseName: "Bench press",
  currentId: "bench",
};

describe("shouldHoldWakeLock", () => {
  it("is true while running before the end and visible", () => {
    expect(shouldHoldWakeLock(running, 1_089_999, true)).toBe(true);
  });

  it("is false at the end, when hidden, when idle and when over", () => {
    expect(shouldHoldWakeLock(running, 1_090_000, true)).toBe(false);
    expect(shouldHoldWakeLock(running, 1_050_000, false)).toBe(false);
    expect(shouldHoldWakeLock(REST_IDLE, 1_050_000, true)).toBe(false);
    expect(shouldHoldWakeLock(over, 1_050_000, true)).toBe(false);
  });
});

describe("wakeLockNotice", () => {
  it("has a text for unsupported and for refused", () => {
    expect(wakeLockNotice("unsupported")).toBe(
      "Can't keep the screen on in this browser",
    );
    expect(wakeLockNotice("refused")).toBe(
      "Can't keep the screen on right now",
    );
  });

  it("has none for any other outcome", () => {
    expect(wakeLockNotice("held")).toBe("");
    expect(wakeLockNotice("pending")).toBe("");
  });
});
