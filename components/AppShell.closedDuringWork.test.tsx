import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { forceCloseDatabase } from "fake-indexeddb";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HistoryPage from "@/app/history/page";
import { DATABASE_NAME, StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  backupFile,
  LAST_EXPORT_KEY,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import { exportButton } from "@/testing/backupScreen";
import {
  appLog,
  CLOSED_LOG,
  CLOSED_TEXT,
  closeByBrowser,
  DatabaseProbe,
} from "@/testing/browserClose";
import { spyOnDownloads } from "@/testing/downloadSpy";
import type { FakeWakeLock } from "@/testing/fakeWakeLock";
import { findReplaceButton, jsonFile } from "@/testing/importScreen";
import { restBeeperWithReset } from "@/testing/pageBeeperReset";
import { deleteRawDatabase, readRawDatabase } from "@/testing/rawIndexedDb";
import { openField } from "@/testing/sessionFields";
import { addRawSessions, seedPushDaySession } from "@/testing/sessionFixtures";
import {
  legDayZeroReps,
  ROW_DELETE,
} from "@/testing/unreadableHistoryFixtures";
import {
  advance,
  oscillators,
  setUpWakeLockScreen,
  startButton,
  stopButton,
  tearDownWakeLockScreen,
} from "@/testing/wakeLockScreen";
import AppShell from "./AppShell";
import BackupSection from "./BackupSection";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));
vi.mock("@/lib/platform/restBeeper", (importOriginal) =>
  restBeeperWithReset(importOriginal),
);

// database-close-handling, criteria 4, 5 and 6: the browser closes the
// database while storva is in the middle of something.

const LOAD = "Load (kg) for set 1 of Bench press";
const TYPED = "22.5";
const REST_MS = 90_000;

let wake: FakeWakeLock;
let error: ReturnType<typeof vi.spyOn>;
let download: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  wake = setUpWakeLockScreen() as FakeWakeLock;
  error = vi.spyOn(console, "error").mockImplementation(() => {});
  download = spyOnDownloads();
});

afterEach(async () => {
  cleanup();
  download.restore();
  await tearDownWakeLockScreen();
  await deleteRawDatabase(DATABASE_NAME);
});

async function seed<T>(action: (db: StorvaDatabase) => Promise<T>): Promise<T> {
  const db = new StorvaDatabase();
  try {
    return await action(db);
  } finally {
    db.close();
  }
}

function renderShell(page: ReactNode) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const view = render(
    <AppShell>
      <DatabaseProbe />
      {page}
    </AppShell>,
  );
  return { user, ...view };
}

const blocked = async () =>
  expect((await screen.findByRole("alert")).textContent).toBe(CLOSED_TEXT);
const reloadButton = () => screen.getByRole("button", { name: "Reload" });
const storedSession = async () =>
  (await readRawDatabase(DATABASE_NAME)).stores.workout_sessions;

/**
 * The browser aborts the open transaction, then closes the connection, on the
 * first call of one `IDBObjectStore` method of `storeName`; with `key`, on
 * the first that writes the record of that key.
 */
function closeDuring(
  method: "add" | "getAll" | "delete" | "put",
  storeName: string,
  key?: string,
) {
  const original = IDBObjectStore.prototype[method] as (
    ...args: unknown[]
  ) => IDBRequest;
  const hit = { count: 0 };
  vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (
    this: IDBObjectStore,
    ...args: unknown[]
  ) {
    const request = original.apply(this, args);
    const written = (args[0] as { key?: unknown } | undefined)?.key;
    const wanted = key === undefined || written === key;
    if (this.name === storeName && wanted && hit.count === 0) {
      hit.count += 1;
      const transaction = this.transaction;
      const connection = transaction.db;
      transaction.abort();
      forceCloseDatabase(connection as never);
    }
    return request as never;
  });
  return hit;
}

async function startWorkout() {
  const seeded = await seed(seedPushDaySession);
  const view = renderShell(<SessionScreen />);
  await screen.findByRole("button", { name: "Finish workout" });
  return { ...seeded, ...view };
}

async function typeWithoutSaving(user: ReturnType<typeof userEvent.setup>) {
  await user.click(startButton());
  wake.grant();
  await act(async () => {});
  const field = openField(LOAD);
  field.focus();
  fireEvent.change(field, { target: { value: TYPED } });
  return field;
}

describe("criterion 4: during a workout", () => {
  it("never beeps and releases the wake lock once the screen is blocked", async () => {
    const { user } = await startWorkout();
    await typeWithoutSaving(user);
    expect(stopButton()).toBeTruthy();
    expect(wake.sentinels.map((s) => s.releaseCalls)).toEqual([0]);

    await closeByBrowser();
    await blocked();
    advance(REST_MS + 1_000);

    expect(oscillators()).toHaveLength(0);
    expect(wake.sentinels.map((s) => s.releaseCalls)).toEqual([1]);
    expect(wake.requests).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("leaves the stored session unchanged and resumes it, idle, on the next mount", async () => {
    const { user, unmount } = await startWorkout();
    const before = await storedSession();
    await typeWithoutSaving(user);

    await closeByBrowser();
    await blocked();

    expect(await storedSession()).toEqual(before);
    unmount();
    renderShell(<SessionScreen />);
    await screen.findByRole("button", { name: "Finish workout" });
    expect(openField(LOAD).value).toBe("10");
    expect(startButton()).toBeTruthy();
  });

  it("tries to save the typed value as the screen goes, and logs the refusal by error name", async () => {
    const { user } = await startWorkout();
    await typeWithoutSaving(user);

    await closeByBrowser();
    await blocked();

    await waitFor(() =>
      expect(appLog(error).map((line) => line.message)).toEqual([
        CLOSED_LOG,
        "Saving a workout session change failed",
      ]),
    );
    expect(Object.keys(appLog(error)[1].context)).toEqual(["errorName"]);
  });

  it("logs no record's value or name after the close", async () => {
    const { user } = await startWorkout();
    await typeWithoutSaving(user);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.mocked(console.warn);
    error.mockClear();
    warn.mockClear();

    await closeByBrowser();
    await blocked();
    await act(async () => {});

    const lines = [error, warn, log, info].flatMap((spy) =>
      vi
        .mocked(spy as typeof console.log)
        .mock.calls.map((call) => call.map(String).join(" ")),
    );
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join("\n")).not.toMatch(/Bench press|Running|Push day|22\.5/);
  });

  it("gives Reload the first Tab after a text field had focus, and Enter activates it", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    const { user } = await startWorkout();
    const field = await typeWithoutSaving(user);
    expect(document.activeElement).toBe(field);
    await closeByBrowser();
    await blocked();

    await user.tab();

    expect(document.activeElement).toBe(reloadButton());
    await user.keyboard("{Enter}");
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

async function openDeleteDialog() {
  // A record no address can open, so its delete is in the list's row.
  await seed((db) => addRawSessions(db, legDayZeroReps({ id: 42 })));
  const view = renderShell(<HistoryPage />);
  await view.user.click(
    await screen.findByRole("button", { name: new RegExp(ROW_DELETE) }),
  );
  const dialog = await screen.findByRole("dialog");
  return { ...view, dialog };
}

describe("criterion 5: during other work", () => {
  it("leaves no dialog and a usable page when a delete is pending", async () => {
    const { user, dialog } = await openDeleteDialog();
    const before = await storedSession();
    const hit = closeDuring("delete", "workout_sessions");

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await blocked();

    expect(hit.count).toBe(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("dialog, [inert]")).toBeNull();
    expect(document.body.getAttribute("style")).toBeFalsy();
    expect(screen.getAllByRole("button")).toEqual([reloadButton()]);
    expect(await storedSession()).toEqual(before);
    await user.tab();
    expect(document.activeElement).toBe(reloadButton());
  });

  it("gives Reload the first Tab after an open dialog had focus", async () => {
    const { user, dialog } = await openDeleteDialog();
    expect(dialog.contains(document.activeElement)).toBe(true);

    await closeByBrowser();
    await blocked();
    await user.tab();

    expect(document.activeElement).toBe(reloadButton());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps exactly the old records when an import is cut off mid-write", async () => {
    await seed(seedBackupDatabase);
    const before = await seed(storedData);
    const { user, container } = renderShell(<BackupSection />);
    await screen.findByRole("button", { name: "Import" });
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(input, jsonFile(backupFile()));
    const replace = await findReplaceButton();
    // The last store written: the other three are cleared and refilled.
    const hit = closeDuring("add", "muscle_groups");

    await user.click(replace);
    await blocked();

    expect(hit.count).toBe(1);
    expect(await seed(storedData)).toEqual(before);
    expect(screen.queryByText(/Backup imported|Couldn't import/)).toBeNull();
  });

  async function readyToExport() {
    await seed(seedBackupDatabase);
    const view = renderShell(<BackupSection />);
    await screen.findByRole("button", { name: "Export" });
    return view;
  }

  const lastExportAt = async () =>
    (
      (await readRawDatabase(DATABASE_NAME)).stores.meta as {
        key: string;
        value: unknown;
      }[]
    ).find((entry) => entry.key === LAST_EXPORT_KEY)?.value;

  it("starts no download when an export's read is cut off", async () => {
    const { user } = await readyToExport();
    const hit = closeDuring("getAll", "exercises");

    await user.click(exportButton());
    // The read fails just before the `close` event, as in a browser.
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(CLOSED_TEXT),
    );

    expect(hit.count).toBe(1);
    expect(download.downloads).toEqual([]);
    expect(screen.queryByText(/Couldn't export/)).toBeNull();
  });

  it("keeps the downloaded file when the close comes while the export date is saved", async () => {
    const { user } = await readyToExport();
    const before = await lastExportAt();
    // The storage check saved at launch writes to `meta` too.
    const hit = closeDuring("put", "meta", LAST_EXPORT_KEY);

    await user.click(exportButton());
    await blocked();

    expect(hit.count).toBe(1);
    expect(download.downloads).toHaveLength(1);
    expect(await lastExportAt()).toEqual(before);
  });
});
