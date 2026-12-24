import { afterEach, describe, expect, it, vi } from "vitest";
import { lastExportAt, storedData } from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { saveLastExportAt } from "./saveLastExportAt";

const databases = testDatabaseFactory("storva-save-last-export");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("saveLastExportAt", () => {
  it("keeps the latest export's value, even an earlier time, and touches no data", async () => {
    const db = databases.open();
    const before = await storedData(db);

    await saveLastExportAt(db, "2026-12-25T01:30:00.000Z");
    await saveLastExportAt(db, "2026-01-01T00:00:00.000Z");

    expect(await lastExportAt(db)).toBe("2026-01-01T00:00:00.000Z");
    expect(await db.meta.count()).toBe(1);
    expect(await storedData(db)).toEqual(before);
  });

  it("rejects and keeps the old value when the write fails", async () => {
    const db = databases.open();
    await saveLastExportAt(db, "2026-01-01T00:00:00.000Z");
    const put = spyOnStore("meta", "put", () => true);

    await expect(
      saveLastExportAt(db, "2026-12-25T01:30:00.000Z"),
    ).rejects.toThrow();

    expect(put.failures).toBe(1);
    vi.restoreAllMocks();
    expect(await lastExportAt(db)).toBe("2026-01-01T00:00:00.000Z");
  });
});
