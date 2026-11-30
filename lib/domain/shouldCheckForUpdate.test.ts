import { describe, expect, it } from "vitest";
import {
  shouldCheckForUpdate,
  UPDATE_CHECK_INTERVAL_MS,
} from "./shouldCheckForUpdate";

const LAST_CHECK = new Date("2026-11-30T10:00:00.000Z");

function minutesAfterLastCheck(minutes: number): Date {
  return new Date(LAST_CHECK.getTime() + minutes * 60 * 1000);
}

describe("shouldCheckForUpdate", () => {
  it("uses a 60-minute interval", () => {
    expect(UPDATE_CHECK_INTERVAL_MS).toBe(60 * 60 * 1000);
  });

  it("checks at launch when online and nothing was checked yet", () => {
    expect(
      shouldCheckForUpdate({
        online: true,
        now: LAST_CHECK,
        lastCheckAt: null,
      }),
    ).toBe(true);
  });

  it("never checks at launch while offline", () => {
    expect(
      shouldCheckForUpdate({
        online: false,
        now: LAST_CHECK,
        lastCheckAt: null,
      }),
    ).toBe(false);
  });

  it("never checks while offline even when the interval has passed", () => {
    expect(
      shouldCheckForUpdate({
        online: false,
        now: minutesAfterLastCheck(120),
        lastCheckAt: LAST_CHECK,
      }),
    ).toBe(false);
  });

  it("skips the check when less than 60 minutes have passed", () => {
    expect(
      shouldCheckForUpdate({
        online: true,
        now: minutesAfterLastCheck(59),
        lastCheckAt: LAST_CHECK,
      }),
    ).toBe(false);
  });

  it("skips the check one millisecond before the interval ends", () => {
    expect(
      shouldCheckForUpdate({
        online: true,
        now: new Date(LAST_CHECK.getTime() + UPDATE_CHECK_INTERVAL_MS - 1),
        lastCheckAt: LAST_CHECK,
      }),
    ).toBe(false);
  });

  it("checks again exactly 60 minutes after the last check", () => {
    expect(
      shouldCheckForUpdate({
        online: true,
        now: minutesAfterLastCheck(60),
        lastCheckAt: LAST_CHECK,
      }),
    ).toBe(true);
  });

  it("checks when the device clock moved backwards past the last check", () => {
    expect(
      shouldCheckForUpdate({
        online: true,
        now: minutesAfterLastCheck(-5),
        lastCheckAt: LAST_CHECK,
      }),
    ).toBe(true);
  });
});
