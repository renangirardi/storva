import { renderHook, waitFor } from "@testing-library/react";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { useStoragePersistence } from "./useStoragePersistence";

const TEST_DATABASE_NAME = "storva-storage-test";
const LAUNCH = new Date("2026-11-30T10:00:00.000Z");

let database: StorvaDatabase | undefined;

async function openDatabase(): Promise<StorvaDatabase> {
  database = new StorvaDatabase({ name: TEST_DATABASE_NAME });
  await database.open();
  return database;
}

function stubNavigatorStorage(storage: unknown): void {
  Object.defineProperty(navigator, "storage", {
    value: storage,
    configurable: true,
  });
}

function storageApi(persisted: boolean, persistResult: boolean) {
  return {
    persisted: vi.fn(async () => persisted),
    persist: vi.fn(async () => persistResult),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(LAUNCH);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (navigator as { storage?: unknown }).storage;
  database?.close();
  database = undefined;
  await Dexie.delete(TEST_DATABASE_NAME);
});

describe("useStoragePersistence (criterion 16)", () => {
  it("does not check persistence before the database is open", () => {
    const storage = storageApi(true, true);
    stubNavigatorStorage(storage);

    const { result } = renderHook(() => useStoragePersistence(null));

    expect(result.current).toBeNull();
    expect(storage.persisted).not.toHaveBeenCalled();
  });

  it("records a persisted result without requesting persistence", async () => {
    const storage = storageApi(true, true);
    stubNavigatorStorage(storage);
    const db = await openDatabase();

    const { result } = renderHook(() => useStoragePersistence(db));

    await waitFor(() => expect(result.current).not.toBeNull());
    expect(storage.persist).not.toHaveBeenCalled();
    expect(await db.meta.get("storagePersistence")).toEqual({
      key: "storagePersistence",
      value: {
        persisted: true,
        supported: true,
        checkedAt: LAUNCH.toISOString(),
      },
    });
  });

  it("requests persistence when not yet persisted and records the grant", async () => {
    const storage = storageApi(false, true);
    stubNavigatorStorage(storage);
    const db = await openDatabase();

    const { result } = renderHook(() => useStoragePersistence(db));

    await waitFor(() => expect(result.current?.persisted).toBe(true));
    expect(storage.persist).toHaveBeenCalledTimes(1);
    expect((await db.meta.get("storagePersistence"))?.value).toMatchObject({
      persisted: true,
    });
  });

  it("records a denied request as not persisted", async () => {
    stubNavigatorStorage(storageApi(false, false));
    const db = await openDatabase();

    const { result } = renderHook(() => useStoragePersistence(db));

    await waitFor(() =>
      expect(result.current).toEqual({
        persisted: false,
        supported: true,
        checkedAt: LAUNCH.toISOString(),
      }),
    );
    expect((await db.meta.get("storagePersistence"))?.value).toEqual(
      result.current,
    );
  });

  it("records a missing navigator.storage as not supported", async () => {
    const db = await openDatabase();

    const { result } = renderHook(() => useStoragePersistence(db));

    await waitFor(() =>
      expect(result.current).toEqual({
        persisted: false,
        supported: false,
        checkedAt: LAUNCH.toISOString(),
      }),
    );
  });

  it("records a throwing API as not persisted", async () => {
    stubNavigatorStorage({
      persisted: () => Promise.reject(new Error("SecurityError")),
      persist: async () => true,
    });
    const db = await openDatabase();

    const { result } = renderHook(() => useStoragePersistence(db));

    await waitFor(() =>
      expect(result.current).toMatchObject({
        persisted: false,
        supported: true,
      }),
    );
  });

  it("overwrites the stored value with the latest launch's check", async () => {
    const db = await openDatabase();
    stubNavigatorStorage(storageApi(false, false));
    const firstLaunch = renderHook(() => useStoragePersistence(db));
    await waitFor(() => expect(firstLaunch.result.current).not.toBeNull());
    firstLaunch.unmount();

    const nextLaunch = new Date("2026-12-01T08:00:00.000Z");
    vi.setSystemTime(nextLaunch);
    stubNavigatorStorage(storageApi(false, true));
    const secondLaunch = renderHook(() => useStoragePersistence(db));
    await waitFor(() =>
      expect(secondLaunch.result.current?.persisted).toBe(true),
    );

    expect((await db.meta.get("storagePersistence"))?.value).toEqual({
      persisted: true,
      supported: true,
      checkedAt: nextLaunch.toISOString(),
    });
  });

  it("still reports the result and logs an error when it cannot be recorded", async () => {
    stubNavigatorStorage(storageApi(true, true));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const db = await openDatabase();
    db.close({ disableAutoOpen: true });

    const { result } = renderHook(() => useStoragePersistence(db));

    await waitFor(() => expect(result.current?.persisted).toBe(true));
    expect(JSON.parse(consoleError.mock.calls[0][0] as string)).toMatchObject({
      level: "error",
      message: "Could not record the storage persistence check",
    });
  });
});
