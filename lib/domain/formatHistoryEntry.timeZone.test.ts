import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formatHistoryDurationLine } from "./formatHistoryEntry";

// Workout-history criterion 27 pins the test time zone to Europe/London.
// Kept apart from formatHistoryEntry.test.ts (max-lines) so only these tests
// change the process time zone.
describe("formatHistoryDurationLine", () => {
  describe("in Europe/London (criterion 27)", () => {
    // Same approach as lib/domain/isSessionExpired.test.ts (Node re-reads
    // TZ when it changes), but restored to the zone resolved before: on
    // Windows, deleting TZ leaves Node on the last zone set.
    const originalTz =
      process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    beforeEach(() => {
      process.env.TZ = "Europe/London";
    });
    afterEach(() => {
      process.env.TZ = originalTz;
    });

    it("measures 00:30Z to 01:25Z on 25 Oct 2026, across the BST to GMT change, as Took 55:00 (criterion 27)", () => {
      const startedAt = "2026-10-25T00:30:00.000Z";
      const finishedAt = "2026-10-25T01:25:00.000Z";
      // The zone took effect: 01:30 BST, then 01:25 GMT on the wall clock.
      expect(new Date(startedAt).getHours()).toBe(1);
      expect(new Date(startedAt).getTimezoneOffset()).toBe(-60);
      expect(new Date(finishedAt).getTimezoneOffset()).toBe(0);

      expect(
        formatHistoryDurationLine({
          startedAt,
          finishedAt,
          finishedBy: "finish",
        }),
      ).toBe("Took 55:00");
    });

    it("measures 23:40Z on 1 Dec to 00:35Z on 2 Dec 2026, across midnight, as Took 55:00 (criterion 27)", () => {
      expect(
        formatHistoryDurationLine({
          startedAt: "2026-12-01T23:40:00.000Z",
          finishedAt: "2026-12-02T00:35:00.000Z",
          finishedBy: "finish",
        }),
      ).toBe("Took 55:00");
    });
  });
});
