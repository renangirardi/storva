import { afterEach, describe, expect, it, vi } from "vitest";
import { backupData } from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { replaceAllData } from "./replaceAllData";
import { saveExportReminderDismissedAt } from "./saveExportReminderDismissedAt";
import { saveLastExportAt } from "./saveLastExportAt";

const databases = testDatabaseFactory("storva-save-export-reminder");
const KEY = "exportReminderDismissedAt";
const TAPPED_AT = "2026-12-24T12:00:00.000Z";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("saveExportReminderDismissedAt", () => {
  it("stores the time in meta, replacing an earlier one", async () => {
    const db = databases.open();

    await saveExportReminderDismissedAt(db, "2026-12-01T12:00:00.000Z");
    await saveExportReminderDismissedAt(db, TAPPED_AT);

    expect(await db.meta.toArray()).toEqual([{ key: KEY, value: TAPPED_AT }]);
  });

  it("is left unchanged by an export and by an import (data contract)", async () => {
    const db = databases.open();
    await saveExportReminderDismissedAt(db, TAPPED_AT);

    await saveLastExportAt(db, "2026-12-25T12:00:00.000Z");
    await replaceAllData(db, backupData());

    expect((await db.meta.get(KEY))?.value).toBe(TAPPED_AT);
  });

  it("rejects and keeps the old time when the write fails", async () => {
    const db = databases.open();
    await saveExportReminderDismissedAt(db, "2026-12-01T12:00:00.000Z");
    const put = spyOnStore("meta", "put", () => true);

    await expect(
      saveExportReminderDismissedAt(db, TAPPED_AT),
    ).rejects.toThrow();

    expect(put.failures).toBe(1);
    vi.restoreAllMocks();
    expect((await db.meta.get(KEY))?.value).toBe("2026-12-01T12:00:00.000Z");
  });
});
