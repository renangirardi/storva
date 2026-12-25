import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readExportReminderRecords } from "@/lib/db/readExportReminderRecords";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addFinished,
  changeVisibility,
  daysFromNow,
  NOW,
  PERSISTED,
  reminderRead,
  setNow,
  watchForReturnListener,
} from "@/testing/exportReminderScreen";
import { useExportReminder } from "./useExportReminder";

vi.mock("@/lib/db/readExportReminderRecords", { spy: true });

const databases = testDatabaseFactory("storva-use-export-reminder");

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(readExportReminderRecords).mockClear();
  await databases.dispose();
});

function renderReminder(
  db: StorvaDatabase | null,
  storage: StoragePersistenceState | null = PERSISTED,
) {
  return renderHook(() => useExportReminder(db, storage));
}

async function openWithFinished() {
  const db = databases.open();
  await addFinished(db);
  return db;
}

describe("useExportReminder", () => {
  it("is false without a database and reads nothing", () => {
    const { result } = renderReminder(null);

    expect(result.current).toBe(false);
    expect(readExportReminderRecords).not.toHaveBeenCalled();
  });

  it("stays false while the storage state is unknown, then follows it", async () => {
    setNow();
    const db = await openWithFinished();
    const { result, rerender } = renderHook(
      ({ storage }) => useExportReminder(db, storage),
      { initialProps: { storage: null as StoragePersistenceState | null } },
    );
    await reminderRead(readExportReminderRecords);
    expect(result.current).toBe(false);

    rerender({ storage: PERSISTED });

    expect(result.current).toBe(true);
  });

  it.each([
    ["an export", "lastExportAt"],
    ["a Later", "dismissedAt"],
  ])(
    "takes the time after the read, so %s saved during it is not in the future (criterion 5)",
    async (_name, field) => {
      setNow();
      const savedAt = daysFromNow(1);
      vi.mocked(readExportReminderRecords).mockImplementationOnce(async () => {
        vi.setSystemTime(savedAt);
        return {
          lastExportAt: undefined,
          dismissedAt: undefined,
          latestFinishedAt: NOW.toISOString(),
          [field]: savedAt.toISOString(),
        };
      });
      const { result } = renderReminder(databases.open());

      await reminderRead(readExportReminderRecords);

      expect(result.current).toBe(false);
    },
  );

  it("judges again on return to the foreground, without reading again", async () => {
    setNow();
    const db = await openWithFinished();
    await db.meta.put({
      key: "lastExportAt",
      value: daysFromNow(-13).toISOString(),
    });
    const listening = watchForReturnListener();
    const { result } = renderReminder(db);
    await reminderRead(readExportReminderRecords);
    // Without the hook's listener, the return to the foreground is lost.
    await listening();
    expect(result.current).toBe(false);

    vi.setSystemTime(daysFromNow(2));
    changeVisibility("hidden");
    expect(result.current).toBe(false);
    changeVisibility("visible");

    expect(result.current).toBe(true);
    expect(readExportReminderRecords).toHaveBeenCalledTimes(1);
  });

  it("judges a change made after a return at its own read time", async () => {
    setNow();
    const db = await openWithFinished();
    const { result } = renderReminder(db);
    await waitFor(() => expect(result.current).toBe(true));
    changeVisibility();

    vi.setSystemTime(daysFromNow(1));
    await db.meta.put({
      key: "exportReminderDismissedAt",
      value: daysFromNow(1).toISOString(),
    });

    await waitFor(() => expect(result.current).toBe(false));
  });

  it("is false and logs once when the data can't be read (criterion 6)", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(readExportReminderRecords).mockRejectedValueOnce(
      new TypeError("boom"),
    );

    const { result } = renderReminder(databases.open());

    await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(1));
    expect(result.current).toBe(false);
  });

  it("removes the very visibility listeners it added once unmounted", async () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const listeners = (spy: typeof add | typeof remove) =>
      spy.mock.calls
        .filter(([type]) => type === "visibilitychange")
        .map(([, listener]) => listener);
    const db = await openWithFinished();
    const { result, unmount } = renderReminder(db);
    await waitFor(() => expect(result.current).toBe(true));

    unmount();

    expect(listeners(add)).not.toHaveLength(0);
    expect(listeners(remove)).toHaveLength(listeners(add).length);
    listeners(add).forEach((added, index) => {
      expect(listeners(remove)[index]).toBe(added);
    });
  });
});
