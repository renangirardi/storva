import { vi } from "vitest";

/**
 * Plain IndexedDB helpers that bypass Dexie, for tests that need a database
 * Dexie did not create (for example one written by a newer schema version)
 * and need to inspect it afterwards without changing it.
 */

export interface RawIndexSeed {
  name: string;
  keyPath: string;
  multiEntry?: boolean;
}

export interface RawStoreSeed {
  name: string;
  keyPath: string;
  indexes?: RawIndexSeed[];
  records?: Record<string, unknown>[];
}

export interface RawDatabaseSnapshot {
  version: number;
  stores: Record<string, unknown[]>;
  indexes: Record<string, string[]>;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Opens `name` at native `version`, creating any missing stores and adding
 * the seed records during the upgrade, then closes the connection.
 */
export function upgradeRawDatabase(
  name: string,
  version: number,
  stores: RawStoreSeed[] = [],
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.onupgradeneeded = () => {
      const db = request.result;
      const transaction = request.transaction!;
      for (const seed of stores) {
        const store = db.objectStoreNames.contains(seed.name)
          ? transaction.objectStore(seed.name)
          : db.createObjectStore(seed.name, { keyPath: seed.keyPath });
        for (const index of seed.indexes ?? []) {
          if (!store.indexNames.contains(index.name)) {
            store.createIndex(index.name, index.keyPath, {
              multiEntry: index.multiEntry ?? false,
            });
          }
        }
        for (const record of seed.records ?? []) {
          store.put(record);
        }
      }
    };
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error(`Upgrade of ${name} blocked`));
  });
}

/** Reads every store at the installed version, without upgrading anything. */
export async function readRawDatabase(
  name: string,
): Promise<RawDatabaseSnapshot> {
  const db = await requestToPromise(indexedDB.open(name));
  try {
    const stores: Record<string, unknown[]> = {};
    const indexes: Record<string, string[]> = {};
    const names = [...db.objectStoreNames].sort();
    for (const storeName of names) {
      const store = db
        .transaction(storeName, "readonly")
        .objectStore(storeName);
      indexes[storeName] = [...store.indexNames].sort();
      stores[storeName] = await requestToPromise(store.getAll());
    }
    return { version: db.version, stores, indexes };
  } finally {
    db.close();
  }
}

/**
 * Writes a record at the installed version, outside Dexie, the way a record
 * seeded through DevTools would be written. Dexie's live queries do not see it.
 */
export async function putRawRecord(
  name: string,
  storeName: string,
  record: Record<string, unknown>,
): Promise<void> {
  const db = await requestToPromise(indexedDB.open(name));
  try {
    const transaction = db.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(record);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Deletes a record outside Dexie, like another storva window whose change
 * notification has not reached this one yet: live queries keep showing it.
 */
export async function deleteRawRecord(
  name: string,
  storeName: string,
  key: string,
): Promise<void> {
  const db = await requestToPromise(indexedDB.open(name));
  try {
    const transaction = db.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(key);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function databaseExists(name: string): Promise<boolean> {
  const databases = await indexedDB.databases();
  return databases.some((info) => info.name === name);
}

export function deleteRawDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/** The stores a `version(3)` storva schema might have: v2's plus one more. */
export const NEWER_SCHEMA_STORES: RawStoreSeed[] = [
  {
    name: "exercises",
    keyPath: "id",
    records: [{ id: "bench", name: "Bench press" }],
  },
  { name: "workouts", keyPath: "id" },
  {
    name: "workout_sessions",
    keyPath: "id",
    indexes: [
      { name: "startedAt", keyPath: "startedAt" },
      { name: "exerciseIds", keyPath: "exerciseIds", multiEntry: true },
    ],
    records: [{ id: "s1", status: "completed" }],
  },
  { name: "meta", keyPath: "key" },
  { name: "muscle_groups", keyPath: "id" },
  { name: "body_measurements", keyPath: "id", records: [{ id: "m1" }] },
];

/** Dexie `version(3)` is native IndexedDB version 30. */
export const NEWER_NATIVE_VERSION = 30;

const heldStores = new Set<() => Promise<void>>();

/** Call in `afterEach`: a test that failed before `release` would hang. */
export async function releaseHeldStores(): Promise<void> {
  await Promise.all([...heldStores].map((release) => release()));
}

/**
 * Holds a readwrite transaction on one store, like another window in the
 * middle of a long write: every later transaction on it waits for `release`.
 */
export async function holdStore(
  name: string,
  storeName: string,
): Promise<{ release: () => Promise<void> }> {
  const db = await requestToPromise(indexedDB.open(name));
  const transaction = db.transaction(storeName, "readwrite");
  const store = transaction.objectStore(storeName);
  let held = true;
  const done = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  // A transaction stays open while it has requests.
  function keepOpen() {
    if (held) {
      store.count().onsuccess = keepOpen;
    }
  }
  await new Promise<void>((resolve) => {
    store.count().onsuccess = () => {
      resolve();
      keepOpen();
    };
  });
  async function release() {
    heldStores.delete(release);
    held = false;
    await done;
    db.close();
  }
  heldStores.add(release);
  return { release };
}

type StoreMethod =
  "add" | "clear" | "put" | "delete" | "get" | "getAll" | "openCursor";

/**
 * Makes one `IDBObjectStore` method of one store throw while `fails` says so,
 * and counts the calls and failures. Undo with `vi.restoreAllMocks()`.
 */
export function spyOnStore(
  storeName: string,
  method: StoreMethod,
  fails: (value: never) => boolean = () => false,
): { calls: number; failures: number } {
  const counts = { calls: 0, failures: 0 };
  const original = IDBObjectStore.prototype[method] as (
    ...args: unknown[]
  ) => unknown;
  function replacement(this: IDBObjectStore, ...args: unknown[]): unknown {
    if (this.name === storeName) {
      counts.calls += 1;
      if (fails(args[0] as never)) {
        counts.failures += 1;
        throw new DOMException("Injected failure", "QuotaExceededError");
      }
    }
    return original.apply(this, args);
  }
  vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(
    replacement as never,
  );
  return counts;
}
