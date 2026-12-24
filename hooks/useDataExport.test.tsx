import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { writeDamaged } from "@/testing/backupFixtures";
import { spyOnDownloads } from "@/testing/downloadSpy";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { useDataExport } from "./useDataExport";

const databases = testDatabaseFactory("storva-use-data-export");
let spy: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  spy = spyOnDownloads();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  spy.restore();
  await databases.dispose();
});

async function damagedExport() {
  const db = databases.open();
  await writeDamaged(db, "exercises", { id: "hook-damaged" });
  const hook = renderHook(() => useDataExport(db, "1.0"));
  act(() => hook.result.current.start());
  await waitFor(() => expect(hook.result.current.damage).not.toBeNull());
  await waitFor(() => expect(hook.result.current.busy).toBe(false));
  return hook;
}

describe("useDataExport", () => {
  it("does nothing without a database", () => {
    const { result } = renderHook(() => useDataExport(null, "1.0"));

    act(() => result.current.start());

    expect(result.current).toMatchObject({
      busy: false,
      outcome: null,
      damage: null,
    });
  });

  it("ignores a new start while the dialog is waiting for an answer", async () => {
    const { result } = await damagedExport();
    const read = spyOnStore("exercises", "getAll");

    act(() => result.current.start());

    expect(result.current.busy).toBe(false);
    expect(read.calls).toBe(0);
  });

  it("has nothing left to confirm after cancel", async () => {
    const { result } = await damagedExport();
    const { confirm, cancel } = result.current;

    act(() => {
      cancel();
      confirm();
    });

    expect(result.current.damage).toBeNull();
    expect(result.current.outcome).toBeNull();
    expect(spy.downloads).toEqual([]);
  });

  it("uses the waiting read once when confirmed twice", async () => {
    const { result } = await damagedExport();
    const { confirm } = result.current;

    act(() => {
      confirm();
      confirm();
    });
    await waitFor(() => expect(result.current.outcome).toBe("started"));

    expect(spy.downloads).toHaveLength(1);
  });
});
