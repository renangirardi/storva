import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeAudioContext,
  installFakeAudioContext,
} from "@/testing/fakeAudioContext";
import {
  BEEP_FREQUENCY_HZ,
  BEEP_GAIN,
  BEEP_GAP_SECONDS,
  BEEP_RAMP_SECONDS,
  BEEP_TONE_COUNT,
  BEEP_TONE_SECONDS,
  createRestBeeper,
} from "./restBeeper";

// rest-timer-beep, criterion 6 (adapter at the boundary) and Scope items
// 1, 2 and 7, against a stubbed AudioContext.

let restore: () => void;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  restore = installFakeAudioContext();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  restore();
  vi.restoreAllMocks();
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("unlock", () => {
  it("creates the context on the first call and resumes it when suspended", () => {
    const beeper = createRestBeeper();
    expect(FakeAudioContext.instances).toHaveLength(0);

    beeper.unlock();

    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(FakeAudioContext.instances[0].resumeCalls).toBe(1);
  });

  it("reuses the context on later calls and resumes only when not running", () => {
    const beeper = createRestBeeper();
    beeper.unlock();
    beeper.unlock();
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(FakeAudioContext.instances[0].resumeCalls).toBe(1);

    FakeAudioContext.instances[0].state = "suspended";
    beeper.unlock();
    expect(FakeAudioContext.instances[0].resumeCalls).toBe(2);
  });

  it("does not resume a context that is already running", () => {
    FakeAudioContext.initialState = "running";
    createRestBeeper().unlock();
    expect(FakeAudioContext.instances[0].resumeCalls).toBe(0);
  });

  it("never plays a sound and never closes the context", () => {
    const beeper = createRestBeeper();
    beeper.unlock();
    beeper.unlock();
    const [context] = FakeAudioContext.instances;
    expect(context.oscillators).toHaveLength(0);
    expect(context.closeCalls).toBe(0);
  });

  it("falls back to webkitAudioContext when AudioContext is missing", () => {
    const scope = window as unknown as Record<string, unknown>;
    scope.webkitAudioContext = FakeAudioContext;
    scope.AudioContext = undefined;
    createRestBeeper().unlock();
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("beep", () => {
  it("does nothing when unlock never ran", () => {
    createRestBeeper().beep();
    expect(FakeAudioContext.instances).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("plays three 880 Hz sine tones, 150 ms long and 100 ms apart, on a running context", () => {
    FakeAudioContext.initialState = "running";
    const beeper = createRestBeeper();
    beeper.unlock();
    beeper.beep();

    const [context] = FakeAudioContext.instances;
    expect(context.resumeCalls).toBe(0);
    expect(context.oscillators).toHaveLength(BEEP_TONE_COUNT);
    expect(BEEP_TONE_COUNT).toBe(3);
    context.oscillators.forEach((oscillator, index) => {
      const start = context.currentTime + index * 0.25;
      expect(oscillator.type).toBe("sine");
      expect(oscillator.frequency).toBe(880);
      expect(oscillator.startedAt).toBeCloseTo(start, 10);
      expect(oscillator.stoppedAt).toBeCloseTo(start + 0.15, 10);
      expect(oscillator.connectedToDestination).toBe(true);
    });
  });

  it("ramps each tone's gain 0 to 0.6 to 0 with a 10 ms ramp", () => {
    FakeAudioContext.initialState = "running";
    const beeper = createRestBeeper();
    beeper.unlock();
    beeper.beep();

    const [first] = FakeAudioContext.instances[0].oscillators;
    const start = 5;
    expect(first.gainEvents).toEqual([
      { kind: "set", value: 0, time: start },
      { kind: "ramp", value: 0.6, time: start + 0.01 },
      { kind: "set", value: 0.6, time: start + 0.15 - 0.01 },
      { kind: "ramp", value: 0, time: start + 0.15 },
    ]);
  });

  it("keeps the named constants at the briefed pattern", () => {
    expect(BEEP_FREQUENCY_HZ).toBe(880);
    expect(BEEP_TONE_SECONDS).toBe(0.15);
    expect(BEEP_GAP_SECONDS).toBe(0.1);
    expect(BEEP_GAIN).toBe(0.6);
    expect(BEEP_RAMP_SECONDS).toBe(0.01);
  });

  it("resumes a suspended context first, then plays", () => {
    const beeper = createRestBeeper();
    beeper.unlock();
    const [context] = FakeAudioContext.instances;
    context.state = "suspended";

    beeper.beep();

    expect(context.resumeCalls).toBe(2);
    expect(context.oscillators).toHaveLength(3);
  });

  it("creates no second context, however many beeps", () => {
    FakeAudioContext.initialState = "running";
    const beeper = createRestBeeper();
    beeper.unlock();
    beeper.beep();
    beeper.beep();
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(FakeAudioContext.instances[0].oscillators).toHaveLength(6);
  });
});

describe("failures are silent and logged once per beeper", () => {
  it("logs one warn and does not throw when no AudioContext exists", () => {
    const scope = window as unknown as Record<string, unknown>;
    scope.AudioContext = undefined;
    scope.webkitAudioContext = undefined;
    const beeper = createRestBeeper();

    expect(() => {
      beeper.unlock();
      beeper.unlock();
      beeper.beep();
    }).not.toThrow();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('"level":"warn"');
  });

  it("logs once when the constructor throws, and retries on a later unlock", () => {
    FakeAudioContext.constructorError = new Error("blocked");
    const beeper = createRestBeeper();
    expect(() => beeper.unlock()).not.toThrow();
    expect(() => beeper.unlock()).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("blocked");

    FakeAudioContext.constructorError = null;
    beeper.unlock();
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("logs once when resume rejects, plays nothing harmful, and recovers", async () => {
    FakeAudioContext.resumeError = new Error("not allowed");
    const beeper = createRestBeeper();
    beeper.unlock();
    beeper.beep();
    beeper.beep();
    await flush();

    expect(warn).toHaveBeenCalledTimes(1);

    FakeAudioContext.resumeError = null;
    FakeAudioContext.instances[0].oscillators.length = 0;
    beeper.beep();
    await flush();
    expect(FakeAudioContext.instances[0].oscillators).toHaveLength(3);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("logs once and does not throw when resume throws synchronously", () => {
    const beeper = createRestBeeper();
    beeper.unlock();
    const [context] = FakeAudioContext.instances;
    context.state = "suspended";
    context.resume = () => {
      throw new Error("boom");
    };
    expect(() => beeper.beep()).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("does not throw when scheduling a tone fails", () => {
    FakeAudioContext.initialState = "running";
    const beeper = createRestBeeper();
    beeper.unlock();
    FakeAudioContext.instances[0].createOscillator = () => {
      throw new Error("no oscillator");
    };
    expect(() => beeper.beep()).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("logs once per beeper, not once per process", () => {
    const scope = window as unknown as Record<string, unknown>;
    scope.AudioContext = undefined;
    createRestBeeper().unlock();
    createRestBeeper().unlock();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
