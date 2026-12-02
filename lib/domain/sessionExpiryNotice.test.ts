import { describe, expect, it } from "vitest";
import { localTime } from "@/testing/sessionFixtures";
import {
  sessionExpiryNoticeSchema,
  sessionExpiryNoticeText,
} from "./sessionExpiryNotice";

const STARTED = localTime(2026, 10, 30, 18, 5).toISOString();

describe("sessionExpiryNoticeText (criteria 19b and 19c)", () => {
  it("says a finished session was finished and defaults updated", () => {
    expect(
      sessionExpiryNoticeText({
        outcome: "finished",
        workoutName: "Push day",
        startedAt: STARTED,
      }),
    ).toBe(
      'Your "Push day" workout from 30 Nov 2026 was finished automatically because the day changed. Exercise defaults were updated from the sets marked done.',
    );
  });

  it("says a session with no done set was discarded", () => {
    expect(
      sessionExpiryNoticeText({
        outcome: "discarded",
        workoutName: "Push day",
        startedAt: STARTED,
      }),
    ).toBe(
      'Your "Push day" workout from 30 Nov 2026 was discarded automatically because the day changed and no set was marked done.',
    );
  });
});

describe("sessionExpiryNoticeSchema", () => {
  it("accepts a stored notice", () => {
    expect(
      sessionExpiryNoticeSchema.safeParse({
        outcome: "finished",
        workoutName: "Legs",
        startedAt: STARTED,
      }).success,
    ).toBe(true);
  });

  it.each([
    ["an unknown outcome", { outcome: "expired" }],
    ["a startedAt that is not ISO 8601", { startedAt: "yesterday" }],
    ["no workout name", { workoutName: undefined }],
  ])("refuses %s", (_label, change) => {
    expect(
      sessionExpiryNoticeSchema.safeParse({
        outcome: "finished",
        workoutName: "Legs",
        startedAt: STARTED,
        ...change,
      }).success,
    ).toBe(false);
  });
});
