import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DATABASE_NAME, StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  databaseExists,
  deleteRawDatabase,
  NEWER_NATIVE_VERSION,
  NEWER_SCHEMA_STORES,
  readRawDatabase,
  upgradeRawDatabase,
} from "@/testing/rawIndexedDb";
import { useDatabaseGuard } from "./useDatabaseGuard";

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await deleteRawDatabase(DATABASE_NAME);
});

function openDatabaseOf(
  state: ReturnType<typeof useDatabaseGuard>["state"],
): StorvaDatabase {
  if (state.status !== "open") {
    throw new Error(`Expected an open database, got ${state.status}`);
  }
  return state.db;
}

describe("useDatabaseGuard", () => {
  it("reports opening before the database is ready", () => {
    const { result } = renderHook(() => useDatabaseGuard());

    expect(result.current.state).toEqual({ status: "opening" });
  });

  it("opens the storva database", async () => {
    const { result } = renderHook(() => useDatabaseGuard());

    await waitFor(() => expect(result.current.state.status).toBe("open"));
    expect(openDatabaseOf(result.current.state).name).toBe(DATABASE_NAME);
  });

  it("blocks on a database written by a newer version and leaves it unchanged", async () => {
    await upgradeRawDatabase(
      DATABASE_NAME,
      NEWER_NATIVE_VERSION,
      NEWER_SCHEMA_STORES,
    );
    const before = await readRawDatabase(DATABASE_NAME);

    const { result } = renderHook(() => useDatabaseGuard());

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: "newer-version" }),
    );
    expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
  });

  it("opens the database on Check again once it is no longer newer", async () => {
    await upgradeRawDatabase(
      DATABASE_NAME,
      NEWER_NATIVE_VERSION,
      NEWER_SCHEMA_STORES,
    );
    const { result } = renderHook(() => useDatabaseGuard());
    await waitFor(() =>
      expect(result.current.state.status).toBe("newer-version"),
    );
    await deleteRawDatabase(DATABASE_NAME);

    act(() => result.current.retry());

    expect(result.current.state).toEqual({ status: "opening" });
    await waitFor(() => expect(result.current.state.status).toBe("open"));
  });

  it("stays blocked on Check again while the database is still newer", async () => {
    await upgradeRawDatabase(
      DATABASE_NAME,
      NEWER_NATIVE_VERSION,
      NEWER_SCHEMA_STORES,
    );
    const before = await readRawDatabase(DATABASE_NAME);
    const { result } = renderHook(() => useDatabaseGuard());
    await waitFor(() =>
      expect(result.current.state.status).toBe("newer-version"),
    );

    act(() => result.current.retry());

    await waitFor(() =>
      expect(result.current.state.status).toBe("newer-version"),
    );
    expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
  });

  it("reports any other open failure with its error name and logs it", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.spyOn(Dexie.prototype, "open").mockRejectedValue(
      new DOMException("Disk full", "QuotaExceededError"),
    );

    const { result } = renderHook(() => useDatabaseGuard());

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: "failed",
        errorName: "QuotaExceededError",
      }),
    );
    expect(JSON.parse(consoleError.mock.calls[0][0] as string)).toMatchObject({
      level: "error",
      message: "Database open failed",
      context: { errorName: "QuotaExceededError" },
    });
    expect(await databaseExists(DATABASE_NAME)).toBe(false);
  });

  it("blocks when another window upgrades the database", async () => {
    const { result } = renderHook(() => useDatabaseGuard());
    await waitFor(() => expect(result.current.state.status).toBe("open"));

    await act(() => upgradeRawDatabase(DATABASE_NAME, NEWER_NATIVE_VERSION));

    expect(result.current.state).toEqual({ status: "updated-elsewhere" });
  });

  it("closes the connection for good when unmounted", async () => {
    const { result, unmount } = renderHook(() => useDatabaseGuard());
    await waitFor(() => expect(result.current.state.status).toBe("open"));
    const db = openDatabaseOf(result.current.state);

    unmount();

    expect(db.isOpen()).toBe(false);
    await expect(db.meta.get("storagePersistence")).rejects.toThrow();
  });
});
