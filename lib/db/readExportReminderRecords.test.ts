import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { localTime } from "@/testing/sessionFixtures";
import { readExportReminderRecords } from "./readExportReminderRecords";
import type { StorvaDatabase } from "./storvaDatabase";

const DATABASE_NAME = "storva-read-export-reminder";
const databases = testDatabaseFactory(DATABASE_NAME);

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

/** A finished session of the given December day, 18:00 to 19:00. */
function finishedOn(day: number) {
  return historyPushDay({
    startedAt: localTime(2026, 11, day, 18),
    finishedAt: localTime(2026, 11, day, 19),
  }).session;
}

const finishedAtOf = (day: number) =>
  localTime(2026, 11, day, 19).toISOString();

/** Newer than 20 Dec: in progress, unreadable and of status "paused". */
async function addSkipped(db: StorvaDatabase) {
  const running: Record<string, unknown> = {
    ...finishedOn(21),
    status: "in-progress",
  };
  delete running.finishedAt;
  delete running.finishedBy;
  const unreadable = { ...finishedOn(22), exercises: "damaged" };
  const paused = { ...finishedOn(23), status: "paused" };
  await db.workoutSessions.bulkAdd([running, unreadable, paused] as never);
}

/**
 * Starts `change` on another connection the moment the first `meta` read is
 * requested. IndexedDB runs it after every transaction already open, and
 * before any opened later.
 */
async function writeOnFirstMetaRead(
  change: (transaction: IDBTransaction) => void,
) {
  const other = await new Promise<IDBDatabase>((resolve) => {
    const request = indexedDB.open(DATABASE_NAME);
    request.onsuccess = () => resolve(request.result);
  });
  const get = IDBObjectStore.prototype.get;
  let written: Promise<void> | undefined;
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(function (
    this: IDBObjectStore,
    key,
  ) {
    const request = get.call(this, key);
    if (this.name === "meta" && !written) {
      const transaction = other.transaction(
        ["meta", "workout_sessions"],
        "readwrite",
      );
      written = new Promise((resolve) => {
        transaction.oncomplete = () => resolve();
      });
      change(transaction);
    }
    return request;
  });
  return {
    async done() {
      expect(written).toBeDefined();
      await written;
      other.close();
    },
  };
}

function watchConsole() {
  return (["log", "info", "warn", "error"] as const).map((method) =>
    vi.spyOn(console, method),
  );
}

describe("readExportReminderRecords (criterion 2: latest finished workout)", () => {
  it("returns the 20 Dec finish, skipping newer sessions, and logs nothing", async () => {
    const db = databases.open();
    await db.workoutSessions.add(finishedOn(20));
    await addSkipped(db);
    const consoles = watchConsole();

    const records = await readExportReminderRecords(db);

    expect(records.latestFinishedAt).toBe(finishedAtOf(20));
    for (const spy of consoles) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("returns no finish with only in-progress, unreadable and paused sessions", async () => {
    const db = databases.open();
    await addSkipped(db);
    const consoles = watchConsole();

    const records = await readExportReminderRecords(db);

    expect(records.latestFinishedAt).toBeUndefined();
    for (const spy of consoles) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("goes by the latest start, whatever order the sessions were written in", async () => {
    const db = databases.open();
    for (const day of [12, 18, 5]) {
      await db.workoutSessions.add(finishedOn(day));
    }

    const records = await readExportReminderRecords(db);

    expect(records.latestFinishedAt).toBe(finishedAtOf(18));
  });

  it("returns nothing from an empty database", async () => {
    const records = await readExportReminderRecords(databases.open());

    expect(records).toEqual({
      lastExportAt: undefined,
      dismissedAt: undefined,
      latestFinishedAt: undefined,
    });
  });

  it("returns one moment's data although a write lands between its reads", async () => {
    const db = databases.open();
    await db.workoutSessions.add(finishedOn(20));
    await db.meta.bulkPut([
      { key: "lastExportAt", value: "before" },
      { key: "exportReminderDismissedAt", value: "before" },
    ]);
    const write = await writeOnFirstMetaRead((transaction) => {
      const meta = transaction.objectStore("meta");
      meta.put({ key: "lastExportAt", value: "after" });
      meta.put({ key: "exportReminderDismissedAt", value: "after" });
      transaction.objectStore("workout_sessions").put(finishedOn(22));
    });

    const records = await readExportReminderRecords(db);
    await write.done();

    expect(records).toEqual({
      lastExportAt: "before",
      dismissedAt: "before",
      latestFinishedAt: finishedAtOf(20),
    });
    expect((await readExportReminderRecords(db)).lastExportAt).toBe("after");
  });

  it("passes both meta values on as stored, even malformed ones", async () => {
    const db = databases.open();
    await db.meta.bulkPut([
      { key: "lastExportAt", value: 5 },
      { key: "exportReminderDismissedAt", value: "x" },
    ]);

    const records = await readExportReminderRecords(db);

    expect(records).toMatchObject({ lastExportAt: 5, dismissedAt: "x" });
  });
});
