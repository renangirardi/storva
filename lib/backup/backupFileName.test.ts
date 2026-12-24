import { afterEach, describe, expect, it } from "vitest";
import { backupFileName } from "./backupFileName";

const zone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

afterEach(() => {
  process.env.TZ = zone;
});

describe("backupFileName", () => {
  it.each([
    ["America/Sao_Paulo", 180, "2026-12-25T01:30:00.000Z", "2026-12-24"],
    ["Asia/Tokyo", -540, "2026-12-24T20:00:00.000Z", "2026-12-25"],
    ["UTC", 0, "2026-01-05T00:00:00.000Z", "2026-01-05"],
  ])("uses the local date in %s", (timeZone, offset, exportedAt, day) => {
    process.env.TZ = timeZone;
    expect(new Date(exportedAt).getTimezoneOffset()).toBe(offset);

    expect(backupFileName(exportedAt)).toBe(`storva-backup-${day}.json`);
  });
});
