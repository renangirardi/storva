import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { localTime } from "@/testing/sessionFixtures";
import {
  isSessionExpired,
  localDateKey,
  sessionExpiryOutcome,
} from "./isSessionExpired";

let zoneBefore: string;

beforeEach(() => {
  zoneBefore =
    process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
});

afterEach(() => {
  // Node reads TZ again on change, so each test can pin its own zone.
  // Never delete TZ: Windows would keep the last zone set.
  process.env.TZ = zoneBefore;
});

function startedAt(date: Date): string {
  return date.toISOString();
}

describe("isSessionExpired (criterion 19a)", () => {
  it.each(["UTC", "America/Sao_Paulo", "Asia/Tokyo", "Pacific/Kiritimati"])(
    "in %s: a session started 30 Nov 23:30 is not expired at 23:59, and is at 1 Dec 00:00",
    (zone) => {
      process.env.TZ = zone;
      const started = startedAt(localTime(2026, 10, 30, 23, 30));

      expect(isSessionExpired(started, localTime(2026, 10, 30, 23, 59))).toBe(
        false,
      );
      expect(isSessionExpired(started, localTime(2026, 11, 1, 0, 0))).toBe(
        true,
      );
    },
  );

  it("is not expired at 23:59 for a session started at 00:05 the same day (not 24 hours)", () => {
    const started = startedAt(localTime(2026, 10, 30, 0, 5));

    expect(isSessionExpired(started, localTime(2026, 10, 30, 23, 59))).toBe(
      false,
    );
  });

  it("is expired one minute after midnight even though only 31 minutes passed", () => {
    const started = startedAt(localTime(2026, 10, 30, 23, 30));

    expect(isSessionExpired(started, localTime(2026, 11, 1, 0, 1))).toBe(true);
  });

  it("is not expired at the exact start time", () => {
    const start = localTime(2026, 10, 30, 18, 5);

    expect(isSessionExpired(startedAt(start), start)).toBe(false);
  });

  it("is not expired when the clock was set back to 29 Nov", () => {
    const started = startedAt(localTime(2026, 10, 30, 18, 5));

    expect(isSessionExpired(started, localTime(2026, 10, 29, 12, 0))).toBe(
      false,
    );
  });

  it.each([
    ["the next month", localTime(2026, 11, 1, 0, 0)],
    ["the next year", localTime(2027, 0, 1, 0, 0)],
  ])("is expired across %s", (_label, now) => {
    const started = startedAt(localTime(2026, 10, 30, 23, 59));

    expect(isSessionExpired(started, now)).toBe(true);
  });

  it("is expired several days later", () => {
    const started = startedAt(localTime(2026, 10, 1, 12, 0));

    expect(isSessionExpired(started, localTime(2026, 10, 9, 8, 0))).toBe(true);
  });

  describe("time zone changes (Edge cases)", () => {
    // The session was started in UTC at 23:30 on 30 Nov (UTC). The check
    // then reads both dates in the zone the device is in now.
    const started = "2026-11-30T23:30:00.000Z";

    it("moving east brings the expiry forward by the offset", () => {
      // 14:00 UTC on 30 Nov is 23:00 in Tokyo; 15:30 UTC is 00:30 on 1 Dec.
      const afternoonStart = "2026-11-30T14:00:00.000Z";
      const now = new Date("2026-11-30T15:30:00Z");

      process.env.TZ = "UTC";
      expect(isSessionExpired(afternoonStart, now)).toBe(false);
      process.env.TZ = "Asia/Tokyo";
      expect(isSessionExpired(afternoonStart, now)).toBe(true);
    });

    it("moving west delays the expiry: in New York the start was still 30 Nov", () => {
      process.env.TZ = "America/New_York";

      // 01:00 UTC on 1 Dec is 20:00 on 30 Nov in New York.
      expect(isSessionExpired(started, new Date("2026-12-01T01:00:00Z"))).toBe(
        false,
      );
      // 05:30 UTC on 1 Dec is 00:30 on 1 Dec in New York.
      expect(isSessionExpired(started, new Date("2026-12-01T05:30:00Z"))).toBe(
        true,
      );
    });

    it("uses the local date across a daylight-saving change, not elapsed hours", () => {
      process.env.TZ = "America/New_York";
      // 1 Nov 2026 is the US fall-back day: 25 hours long.
      const fallBackStart = localTime(2026, 10, 1, 0, 30).toISOString();

      expect(
        isSessionExpired(fallBackStart, localTime(2026, 10, 1, 23, 45)),
      ).toBe(false);
      expect(
        isSessionExpired(fallBackStart, localTime(2026, 10, 2, 0, 0)),
      ).toBe(true);
    });
  });

  it("never expires a session whose startedAt cannot be read", () => {
    expect(isSessionExpired("not a date", localTime(2027, 0, 1))).toBe(false);
  });
});

describe("localDateKey", () => {
  it("orders dates by local calendar day", () => {
    expect(localDateKey(localTime(2026, 10, 30, 23, 59))).toBeLessThan(
      localDateKey(localTime(2026, 11, 1, 0, 0)),
    );
  });

  it("is the same for any two times on one local day", () => {
    expect(localDateKey(localTime(2026, 10, 30, 0, 0))).toBe(
      localDateKey(localTime(2026, 10, 30, 23, 59)),
    );
  });
});

describe("sessionExpiryOutcome", () => {
  const set = (done: boolean) => ({ done }) as never;

  it("is finished when any set is done", () => {
    expect(
      sessionExpiryOutcome({
        exercises: [{ sets: [set(false)] }, { sets: [set(false), set(true)] }],
      }),
    ).toBe("finished");
  });

  it("is discarded when no set is done", () => {
    expect(
      sessionExpiryOutcome({
        exercises: [{ sets: [set(false)] }, { sets: [set(false)] }],
      }),
    ).toBe("discarded");
  });
});
