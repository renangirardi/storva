import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  backupData,
  backupFile,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  FAILED_TEXT,
  findReplaceButton,
  importButton,
  jsonFile,
  logLines,
  renderImport,
  replaceButton,
} from "@/testing/importScreen";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import { snapshotStores } from "@/testing/unreadableHistoryFixtures";
import BackupSection from "./BackupSection";

const NAME = "storva-import-failures";
const databases = testDatabaseFactory(NAME);
const STORES = ["exercises", "workouts", "workout_sessions", "muscle_groups"];
const SECOND_GROUP = "00000000-0000-4000-8000-00000000aaa2";
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  error = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  await databases.dispose();
});

/** The fixture with a second muscle group: the last record written. */
function data() {
  const built = backupData();
  const [chest] = built.muscleGroups;
  built.muscleGroups.push({ ...chest, id: SECOND_GROUP, name: "Back" });
  return built;
}

async function seeded() {
  const db = databases.open();
  await seedBackupDatabase(db);
  return db;
}

async function ask() {
  const db = await seeded();
  const before = await snapshotStores(db);
  const view = renderImport(db);
  const file = jsonFile(backupFile(data()));
  await view.user.upload(view.input, file);
  await findReplaceButton();
  return { db, before, file, ...view };
}

async function expectFailure() {
  expect((await screen.findByRole("alert")).textContent).toBe(FAILED_TEXT);
  expect(logLines(error)).toHaveLength(1);
  expect(document.activeElement).toBe(importButton());
}

async function expectRetryWorks(view: Awaited<ReturnType<typeof ask>>) {
  await view.user.upload(view.input, view.file);
  await view.user.click(await findReplaceButton());
  await screen.findByText(/^Backup imported\./);
  expect(screen.queryByRole("alert")).toBeNull();
  expect((await storedData(view.db)).muscleGroups).toHaveLength(2);
}

type Fault = () => { failures: number };

const FAULTS: [string, Fault][] = [
  ["the first clear fails", () => spyOnStore("exercises", "clear", () => true)],
  [
    "the last clear fails",
    () => spyOnStore("muscle_groups", "clear", () => true),
  ],
  [
    "an add in the first store fails",
    () => spyOnStore("exercises", "add", () => true),
  ],
  [
    "an add in the last store fails",
    () => spyOnStore("muscle_groups", "add", () => true),
  ],
  [
    "the add of the last record fails",
    () =>
      spyOnStore(
        "muscle_groups",
        "add",
        (record: { id: string }) => record.id === SECOND_GROUP,
      ),
  ],
];

describe("all or nothing (data-import criterion 4)", () => {
  it.each(FAULTS)(
    "keeps everything when %s, and works on a retry",
    async (_, fault) => {
      const view = await ask();
      const injected = fault();

      await view.user.click(replaceButton());

      await expectFailure();
      expect(injected.failures).toBeGreaterThan(0);
      expect(logLines(error)[0].context).toEqual({
        errorName: "QuotaExceededError",
      });
      vi.restoreAllMocks();
      expect(await snapshotStores(view.db)).toEqual(view.before);
      await expectRetryWorks(view);
    },
  );

  // A request that fails after `add` returned, unlike the throws above. The
  // logged name is deliberately not asserted.
  it("keeps everything when a request fails asynchronously", async () => {
    const view = await ask();
    const add = IDBObjectStore.prototype.add;
    const spy = vi
      .spyOn(IDBObjectStore.prototype, "add")
      .mockImplementation(function (this: IDBObjectStore, value, key) {
        // The same record twice: the second request fails with its error event.
        if (value.id === SECOND_GROUP) add.call(this, value, key);
        return add.call(this, value, key);
      });

    await view.user.click(replaceButton());

    await expectFailure();
    expect(Object.keys(logLines(error)[0].context)).toEqual(["errorName"]);
    expect(JSON.stringify(logLines(error))).not.toContain(SECOND_GROUP);
    spy.mockRestore();
    expect(await snapshotStores(view.db)).toEqual(view.before);
    await expectRetryWorks(view);
  });

  it("keeps everything when the database is closed, and works once open", async () => {
    const view = await ask();
    view.db.close();

    await view.user.click(replaceButton());

    await expectFailure();
    expect(logLines(error)[0].context).toEqual({
      errorName: "DatabaseClosedError",
    });
    await view.db.open();
    expect(await snapshotStores(view.db)).toEqual(view.before);
    await expectRetryWorks(view);
  });

  it("says so, with no dialog, when the counts can't be read", async () => {
    const db = await seeded();
    const view = renderImport(db);
    db.close();
    // The picker returns focus to the button that opened it.
    importButton().focus();

    fireEvent.change(view.input, {
      target: { files: [jsonFile(backupFile())] },
    });

    expect((await screen.findByRole("alert")).textContent).toBe(FAILED_TEXT);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(logLines(error)).toHaveLength(1);
    expect(document.activeElement).toBe(importButton());
  });

  it("shows another connection all old or all new records, never a mix", async () => {
    const view = await ask();
    const old = await storedData(view.db);
    const other = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(NAME);
      request.onsuccess = () => resolve(request.result);
    });
    const reads: Promise<unknown[][]>[] = [];
    const read = () => {
      const transaction = other.transaction(STORES, "readonly");
      const all = STORES.map(
        (store) =>
          new Promise<unknown[]>((resolve) => {
            const request = transaction.objectStore(store).getAll();
            request.onsuccess = () => resolve(request.result);
          }),
      );
      reads.push(Promise.all(all));
    };
    // One read started at every write the import makes.
    for (const method of ["clear", "add"] as const) {
      const original = IDBObjectStore.prototype[method] as (
        ...args: unknown[]
      ) => IDBRequest;
      vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (
        this: IDBObjectStore,
        ...args: unknown[]
      ) {
        read();
        return original.apply(this, args) as never;
      });
    }

    await view.user.click(replaceButton());
    await screen.findByText(/^Backup imported\./);

    const imported = Object.values(await storedData(view.db));
    const seen = await Promise.all(reads);
    other.close();
    expect(seen.length).toBeGreaterThan(4);
    for (const state of seen) {
      expect([Object.values(old), imported]).toContainEqual(state);
    }
  });

  it("makes one import of two quick taps and keeps Import focused", async () => {
    const view = await ask();
    const clears = spyOnStore("exercises", "clear");
    const picker = vi.spyOn(view.input, "click");
    const { release } = await holdStore(NAME, "exercises");
    const replace = replaceButton();

    fireEvent.click(replace);
    fireEvent.click(replace);

    expect(importButton().getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(importButton());
    fireEvent.click(importButton());
    expect(picker).not.toHaveBeenCalled();
    await act(release);
    await screen.findByText(/^Backup imported\./);
    expect(clears.calls).toBe(1);
    expect(importButton().getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(importButton());
    expect(picker).toHaveBeenCalledTimes(1);
  });

  it("is aria-disabled and focused while a file is checked", async () => {
    const db = await seeded();
    const view = renderImport(db);
    const { release } = await holdStore(NAME, "exercises");
    importButton().focus();

    fireEvent.change(view.input, {
      target: { files: [jsonFile(backupFile())] },
    });

    await waitFor(() =>
      expect(importButton().getAttribute("aria-disabled")).toBe("true"),
    );
    expect(document.activeElement).toBe(importButton());
    await act(release);
    expect(await findReplaceButton()).toBeTruthy();
  });

  it("writes nothing when the screen is left while the file is read", async () => {
    const db = await seeded();
    const before = await snapshotStores(db);
    const readAsText = FileReader.prototype.readAsText;
    let finishRead = async () => {};
    vi.spyOn(FileReader.prototype, "readAsText").mockImplementation(function (
      this: FileReader,
      blob: Blob,
    ) {
      finishRead = () =>
        new Promise<void>((resolve) => {
          this.addEventListener("loadend", () => resolve());
          readAsText.call(this, blob);
        });
    });
    const view = renderImport(db);
    await view.user.upload(view.input, jsonFile(backupFile()));

    view.unmount();
    await act(() => finishRead());

    // Queued behind the check's own read, so that has finished too.
    await db.transaction("rw", db.exercises, () => db.exercises.count());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await snapshotStores(db)).toEqual(before);
  });

  it("completes the import when the screen is left after confirming", async () => {
    const view = await ask();
    const { release } = await holdStore(NAME, "exercises");
    await view.user.click(replaceButton());

    view.unmount();
    await act(release);

    await waitFor(async () =>
      expect((await storedData(view.db)).muscleGroups).toHaveLength(2),
    );
    expect(logLines(error)).toEqual([]);
  });

  it("opens the dialog and imports under React's StrictMode", async () => {
    const db = await seeded();
    const user = userEvent.setup();
    const { container } = render(
      <StrictMode>{withAppShell(<BackupSection />, { db })}</StrictMode>,
    );

    await user.upload(
      container.querySelector<HTMLInputElement>('input[type="file"]')!,
      jsonFile(backupFile()),
    );
    await user.click(await findReplaceButton());

    expect(await screen.findByText(/^Backup imported\./)).toBeTruthy();
  });
});
