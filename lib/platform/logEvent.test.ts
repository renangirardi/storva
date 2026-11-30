import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logEvent } from "./logEvent";

const NOW = new Date("2026-11-30T10:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function parsedLine(spy: { mock: { calls: unknown[][] } }): unknown {
  return JSON.parse(spy.mock.calls[0][0] as string);
}

describe("logEvent", () => {
  it("writes an error as one JSON line to console.error", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    logEvent("error", "Database open failed", {
      errorName: "QuotaExceededError",
    });

    expect(parsedLine(error)).toEqual({
      timestamp: "2026-11-30T10:00:00.000Z",
      level: "error",
      message: "Database open failed",
      context: { errorName: "QuotaExceededError" },
    });
  });

  it("writes a warning to console.warn", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    logEvent("warn", "Update check failed");

    expect(parsedLine(warn)).toMatchObject({ level: "warn" });
  });

  it("writes info to console.info", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    logEvent("info", "Started");

    expect(parsedLine(info)).toMatchObject({
      level: "info",
      message: "Started",
    });
  });

  it("uses an empty context when none is given", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    logEvent("info", "Started");

    expect(parsedLine(info)).toMatchObject({ context: {} });
  });
});
