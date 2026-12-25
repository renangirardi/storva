import { forceCloseDatabase } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  databaseExists,
  deleteRawDatabase,
  readRawDatabase,
} from "@/testing/rawIndexedDb";
import { openStorvaDatabase } from "./openStorvaDatabase";
import { DATABASE_NAME, StorvaDatabase } from "./storvaDatabase";

// database-close-handling: a real database, closed the way the browser does.

const opened: StorvaDatabase[] = [];

async function open() {
  const db = new StorvaDatabase();
  opened.push(db);
  const onClosedByBrowser = vi.fn();
  const result = await openStorvaDatabase(db, { onClosedByBrowser });
  return { db, result, onClosedByBrowser };
}

/** Resolves once the native `close` event has fired. */
function browserCloses(db: StorvaDatabase): Promise<void> {
  const connection = db.backendDB();
  return new Promise((resolve) => {
    connection.addEventListener("close", () => resolve());
    forceCloseDatabase(connection as never);
  });
}

const read = (db: StorvaDatabase) => db.muscleGroups.toArray();
const write = (db: StorvaDatabase) => db.meta.put({ key: "k", value: 1 });
const transact = (db: StorvaDatabase) =>
  db.transaction("rw", [db.exercises, db.meta], () => db.meta.get("k"));

const WORK = [
  ["a read", read],
  ["a write", write],
  ["a transaction", transact],
] as const;

afterEach(async () => {
  opened.splice(0).forEach((db) => db.close({ disableAutoOpen: true }));
  vi.restoreAllMocks();
  await deleteRawDatabase(DATABASE_NAME);
});

describe("criterion 1: closed for good", () => {
  it("rejects a read, a write and a transaction and doesn't recreate deleted data", async () => {
    const { db, onClosedByBrowser } = await open();

    await browserCloses(db);
    await deleteRawDatabase(DATABASE_NAME);

    for (const [, work] of WORK) {
      await expect(work(db)).rejects.toThrow();
    }
    expect(db.isOpen()).toBe(false);
    expect(await databaseExists(DATABASE_NAME)).toBe(false);
    expect(onClosedByBrowser).toHaveBeenCalledTimes(1);
  });

  it("tells the caller once when the close event fires twice", async () => {
    const { db, onClosedByBrowser } = await open();
    const connection = db.backendDB() as never;

    await browserCloses(db);
    forceCloseDatabase(connection);

    expect(onClosedByBrowser).toHaveBeenCalledTimes(1);
  });

  it("still closes for good when no callback was given", async () => {
    const db = new StorvaDatabase();
    opened.push(db);
    await openStorvaDatabase(db);

    await browserCloses(db);

    await expect(read(db)).rejects.toThrow();
    expect(db.isOpen()).toBe(false);
  });
});

describe("a query that meets the closing connection before any event", () => {
  it.each(WORK)(
    "closes for good on %s, without recreating deleted data",
    async (_, work) => {
      const { db, onClosedByBrowser } = await open();
      // A close by the page itself fires no `close` event.
      db.backendDB().close();
      await deleteRawDatabase(DATABASE_NAME);

      await expect(work(db)).rejects.toThrow();

      expect(onClosedByBrowser).toHaveBeenCalledTimes(1);
      expect(db.isOpen()).toBe(false);
      await expect(read(db)).rejects.toThrow();
      expect(await databaseExists(DATABASE_NAME)).toBe(false);
    },
  );

  it("tells the caller once for many queries and the event that follows", async () => {
    const { db, onClosedByBrowser } = await open();
    const connection = db.backendDB();
    connection.close();

    const results = await Promise.allSettled([read(db), write(db), read(db)]);
    forceCloseDatabase(connection as never);

    expect(results.map((result) => result.status)).toEqual([
      "rejected",
      "rejected",
      "rejected",
    ]);
    expect(onClosedByBrowser).toHaveBeenCalledTimes(1);
  });

  it("leaves the connection open on any other transaction error", async () => {
    const transaction = IDBDatabase.prototype.transaction;
    let failing = false;
    // Installed before the open: Dexie binds the method when it connects.
    vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(function (
      this: IDBDatabase,
      ...args
    ) {
      if (failing) {
        throw new DOMException("Injected", "UnknownError");
      }
      return transaction.apply(this, args);
    });
    const { db, onClosedByBrowser } = await open();

    failing = true;
    await expect(read(db)).rejects.toThrow("Injected");
    failing = false;

    expect(await read(db)).toHaveLength(11);
    expect(onClosedByBrowser).not.toHaveBeenCalled();
  });
});

describe("criterion 3: storva's own closes are not the browser's", () => {
  it.each([
    ["close()", (db: StorvaDatabase) => db.close()],
    [
      "close for good",
      (db: StorvaDatabase) => db.close({ disableAutoOpen: true }),
    ],
  ])("stays silent after %s with queries in flight", async (_, close) => {
    const { db, onClosedByBrowser } = await open();
    const before = WORK.map(([, work]) => work(db));
    close(db);
    const after = WORK.map(([, work]) => work(db));

    await Promise.allSettled([...before, ...after]);

    expect(onClosedByBrowser).not.toHaveBeenCalled();
  });

  it.each([
    ["upgrades", () => upgrade()],
    ["deletes", () => deleteRawDatabase(DATABASE_NAME)],
  ])(
    "stays silent when another window %s the database under running queries",
    async (_, otherWindow) => {
      const { db, onClosedByBrowser } = await open();
      let stop = false;
      const loop = async (work: (db: StorvaDatabase) => Promise<unknown>) => {
        while (!stop) {
          await work(db).catch(() => {
            stop = true;
          });
        }
      };
      const running = WORK.map(([, work]) => loop(work));

      await otherWindow();
      await Promise.all(running);

      expect(onClosedByBrowser).not.toHaveBeenCalled();
      expect(db.isOpen()).toBe(false);
    },
  );

  async function upgrade() {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 30);
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }
});

describe("the connection closes while the database is being created", () => {
  it("reports a failed open, not a close by the browser", async () => {
    const db = new StorvaDatabase();
    opened.push(db);
    const onClosedByBrowser = vi.fn();
    const add = IDBObjectStore.prototype.add;
    let added = 0;
    let closed = false;
    vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      const request = add.apply(this, args);
      added += 1;
      // After the last of the default muscle groups is added.
      if (added === 11) {
        const transaction = this.transaction;
        request.addEventListener("success", () => {
          closed = true;
          const connection = transaction.db;
          transaction.abort();
          forceCloseDatabase(connection as never);
        });
      }
      return request;
    });

    const result = await openStorvaDatabase(db, { onClosedByBrowser });

    expect(result.status).toBe("failed");
    expect(closed).toBe(true);
    expect(onClosedByBrowser).not.toHaveBeenCalled();
    expect(db.isOpen()).toBe(false);
  });
});

describe("two windows", () => {
  it("leaves the other window closed after one recreates the database", async () => {
    const first = await open();
    const second = await open();
    await write(first.db);

    await browserCloses(first.db);
    await browserCloses(second.db);
    await deleteRawDatabase(DATABASE_NAME);
    const reloaded = await open();

    expect(first.onClosedByBrowser).toHaveBeenCalledTimes(1);
    expect(second.onClosedByBrowser).toHaveBeenCalledTimes(1);
    expect(reloaded.result.status).toBe("open");
    await expect(write(second.db)).rejects.toThrow();
    expect((await readRawDatabase(DATABASE_NAME)).stores.meta).toEqual([]);
  });
});
