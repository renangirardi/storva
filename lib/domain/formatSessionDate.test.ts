import { describe, expect, it } from "vitest";
import { localTime } from "@/testing/sessionFixtures";
import {
  formatSessionDate,
  formatSessionDateTime,
  formatSessionStarted,
} from "./formatSessionDate";

describe("formatSessionDate", () => {
  it("formats 30 Nov 2026 with an English month abbreviation", () => {
    expect(formatSessionDate(localTime(2026, 10, 30, 18, 5))).toBe(
      "30 Nov 2026",
    );
  });

  it.each([
    [0, "Jan"],
    [4, "May"],
    [8, "Sep"],
    [11, "Dec"],
  ])("uses the abbreviation for month index %i", (month, name) => {
    expect(formatSessionDate(localTime(2027, month, 1))).toBe(`1 ${name} 2027`);
  });

  it("does not pad a single-digit day", () => {
    expect(formatSessionDate(localTime(2026, 11, 5))).toBe("5 Dec 2026");
  });
});

describe("formatSessionDateTime", () => {
  it("uses a 24-hour clock in local time", () => {
    expect(formatSessionDateTime(localTime(2026, 10, 30, 18, 5))).toBe(
      "30 Nov 2026, 18:05",
    );
  });

  it("pads midnight hours and minutes", () => {
    expect(formatSessionDateTime(localTime(2026, 10, 30, 0, 7))).toBe(
      "30 Nov 2026, 00:07",
    );
  });
});

describe("formatSessionStarted (scope item 3)", () => {
  it("reads an ISO startedAt in device-local time", () => {
    expect(
      formatSessionStarted(localTime(2026, 10, 30, 18, 5).toISOString()),
    ).toBe("Started 30 Nov 2026, 18:05");
  });
});
