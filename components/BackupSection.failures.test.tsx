import { screen, waitFor } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  EXPORTED_AT,
  LAST_EXPORT_KEY,
  lastExportAt,
  writeDamaged,
} from "@/testing/backupFixtures";
import {
  exportButton,
  FAILED_TEXT,
  renderBackupSection,
  STARTED_TEXT,
} from "@/testing/backupScreen";
import { downloadedJson, spyOnDownloads } from "@/testing/downloadSpy";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import { setDeviceClock } from "@/testing/sessionFixtures";

const databases = testDatabaseFactory("storva-backup-failures");
const PREVIOUS = "2026-01-01T00:00:00.000Z";
let spy: ReturnType<typeof spyOnDownloads>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  spy = spyOnDownloads();
  error = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  await releaseHeldStores();
  vi.useRealTimers();
  vi.restoreAllMocks();
  spy.restore();
  await databases.dispose();
});

async function ready(): Promise<StorvaDatabase> {
  const db = databases.open();
  await db.meta.put({ key: LAST_EXPORT_KEY, value: PREVIOUS });
  return db;
}

/** Waits until everything queued behind an export's read has run. */
async function settle(db: StorvaDatabase) {
  const stores = [db.exercises, db.workouts, db.muscleGroups];
  await act(async () => {
    await db.transaction("rw", [...stores, db.workoutSessions], () => {});
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

interface Failure {
  /** Arranges the failure and returns how to undo it. */
  arrange: () => () => void;
  /** Whether the failed step came after a URL was created. */
  released: number;
  logged: RegExp;
}

const FAILURES: [string, Failure][] = [
  [
    "the read fails",
    {
      arrange: () => {
        const read = spyOnStore("exercises", "getAll", () => true);
        return () => {
          expect(read.failures).toBeGreaterThan(0);
          vi.mocked(IDBObjectStore.prototype.getAll).mockRestore();
        };
      },
      released: 0,
      logged: /"errorName":"\w+"/,
    },
  ],
  [
    "the file is refused by its own check",
    {
      arrange: () => {
        // A year past 9999 is written `+010000-...`, which the format refuses.
        setDeviceClock(new Date("+010000-01-01T00:00:00.000Z"));
        return () => void vi.useRealTimers();
      },
      released: 0,
      logged: /"issuePaths":\["exportedAt"\]/,
    },
  ],
  [
    "no URL can be created",
    {
      arrange: () => {
        spy.create.mockImplementationOnce(() => {
          throw new TypeError("SECRET-MESSAGE");
        });
        return () => {};
      },
      released: 0,
      logged: /"errorName":"TypeError"/,
    },
  ],
  [
    "the download cannot start",
    {
      arrange: () => {
        const click = spy.click.getMockImplementation()!;
        spy.click.mockImplementation(() => {
          throw new TypeError("SECRET-MESSAGE");
        });
        return () => void spy.click.mockImplementation(click);
      },
      released: 1,
      logged: /"errorName":"TypeError"/,
    },
  ],
];

describe("a failed export (data-export criterion 5)", () => {
  it.each(FAILURES)(
    "alerts, downloads and records nothing when %s, and works on retry",
    async (_, { arrange, released, logged }) => {
      const db = await ready();
      const { user, container } = renderBackupSection(db);
      const undo = arrange();

      await user.click(exportButton());
      const alert = await screen.findByRole("alert");

      expect(alert.textContent).toBe(FAILED_TEXT);
      expect(screen.queryByText(STARTED_TEXT)).toBeNull();
      expect(document.activeElement).toBe(exportButton());
      expect(exportButton().getAttribute("aria-disabled")).toBe("false");
      expect(spy.downloads).toEqual([]);
      expect(spy.revoke).toHaveBeenCalledTimes(released);
      expect(error).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(error.mock.calls[0])).toContain(
        "Exporting a backup failed",
      );
      expect(JSON.stringify(error.mock.calls[0]).replaceAll("\\", "")).toMatch(
        logged,
      );
      expect(JSON.stringify(error.mock.calls)).not.toContain("SECRET");
      expect(await axe(container)).toHaveNoViolations();

      undo();
      expect(await lastExportAt(db)).toBe(PREVIOUS);
      await user.click(exportButton());
      await screen.findByText(STARTED_TEXT);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(spy.downloads).toHaveLength(1);
    },
  );

  it("still says the download started when lastExportAt cannot be written", async () => {
    const db = await ready();
    const { user } = renderBackupSection(db);
    const put = spyOnStore("meta", "put", () => true);

    await user.click(exportButton());
    await screen.findByText(STARTED_TEXT);
    await waitFor(() => expect(error).toHaveBeenCalledTimes(1));

    expect(put.failures).toBe(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(spy.downloads).toHaveLength(1);
    expect(JSON.stringify(error.mock.calls[0])).toContain(
      "Recording the export date failed",
    );
    expect(await lastExportAt(db)).toBe(PREVIOUS);
  });
});

describe("repeated taps (data-export criterion 5)", () => {
  it("makes one read and one download for two quick taps, then exports again", async () => {
    const db = await ready();
    const { user } = renderBackupSection(db);
    const read = spyOnStore("exercises", "getAll");

    act(() => {
      exportButton().click();
      exportButton().click();
    });
    await screen.findByText(STARTED_TEXT);
    await settle(db);

    expect(read.calls).toBe(1);
    expect(spy.downloads).toHaveLength(1);
    await user.click(exportButton());
    await waitFor(() => expect(spy.downloads).toHaveLength(2));
  });

  it("makes one read and one dialog for two quick taps", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = await ready();
    await writeDamaged(db, "exercises", { id: "two-taps" });
    renderBackupSection(db);
    const read = spyOnStore("exercises", "getAll");

    act(() => {
      exportButton().click();
      exportButton().click();
    });
    await screen.findByRole("dialog");
    await settle(db);

    expect(read.calls).toBe(1);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("is aria-disabled, focused and without an old message while running", async () => {
    const db = await ready();
    const { user } = renderBackupSection(db);
    await user.click(exportButton());
    await screen.findByText(STARTED_TEXT);
    const held = await holdStore(db.name, "exercises");

    await user.click(exportButton());

    expect(screen.queryByText(STARTED_TEXT)).toBeNull();
    expect(exportButton().getAttribute("aria-disabled")).toBe("true");
    expect(exportButton().hasAttribute("disabled")).toBe(false);
    expect(document.activeElement).toBe(exportButton());
    await user.click(exportButton());
    await act(() => held.release());
    await screen.findByText(STARTED_TEXT);
    await settle(db);
    expect(spy.downloads).toHaveLength(2);
  });

  it("takes exportedAt from the tap, not from when the read ends", async () => {
    const db = await ready();
    const { user } = renderBackupSection(db);
    const held = await holdStore(db.name, "exercises");
    setDeviceClock(new Date(EXPORTED_AT));
    await user.click(exportButton());
    vi.setSystemTime(new Date("2026-12-25T02:00:00.000Z"));

    await act(() => held.release());
    await screen.findByText(STARTED_TEXT);

    const file = await downloadedJson(spy.downloads[0]);
    expect(file.exportedAt).toBe(EXPORTED_AT);
  });
});

describe("leaving the screen (data-export criterion 5)", () => {
  it("cancels an export whose download has not started", async () => {
    const db = await ready();
    const { user, unmount } = renderBackupSection(db);
    const held = await holdStore(db.name, "exercises");
    const read = spyOnStore("exercises", "getAll");
    await user.click(exportButton());

    unmount();
    await held.release();
    await settle(db);

    expect(read.calls).toBe(1);
    expect(spy.create).not.toHaveBeenCalled();
    expect(spy.downloads).toEqual([]);
    expect(await lastExportAt(db)).toBe(PREVIOUS);
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    ["on the screen", false],
    ["after leaving it", true],
  ])("releases the URL once, after 60 seconds, %s", async (_, leave) => {
    const db = await ready();
    const { user, unmount } = renderBackupSection(db);
    const timer = vi.spyOn(window, "setTimeout");
    await user.click(exportButton());
    await screen.findByText(STARTED_TEXT);
    const releases = timer.mock.calls.filter(([, delay]) => delay === 60_000);
    if (leave) {
      unmount();
    }

    expect(spy.revoke).not.toHaveBeenCalled();
    expect(releases).toHaveLength(1);
    (releases[0][0] as () => void)();
    expect(spy.revoke.mock.calls).toEqual([[spy.downloads[0].url]]);
  });
});
