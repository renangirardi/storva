// @vitest-environment node
// jsdom's binary values are not the ones fake-indexeddb accepts as keys, so
// these cases run outside jsdom (unreadable-session-records criterion 4).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { addRawSessions } from "@/testing/sessionFixtures";
import { legDay, legDayZeroReps } from "@/testing/unreadableHistoryFixtures";
import { deleteUnreadableHistoryEntry } from "./deleteHistoryEntry";
import { listHistoryEntries } from "./listHistoryEntries";

const databases = testDatabaseFactory("storva-binary-history-key");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("an unreadable history record under a binary key", () => {
  it.each([
    ["finished", legDayZeroReps],
    ["of unknown status", () => legDay({ status: "paused" })],
  ])("is listed and deleted alone when %s", async (_, build) => {
    const db = databases.open();
    const id = new Uint8Array([1, 2]);
    await addRawSessions(
      db,
      { ...build(), id },
      { ...build(), id: new Uint8Array([3]) },
    );

    const entries = await listHistoryEntries(db);
    const result = await deleteUnreadableHistoryEntry(db, entries[0].key);
    const left = await listHistoryEntries(db);

    expect(entries.map((entry) => entry.readable)).toEqual([false, false]);
    expect(result).toEqual({ status: "deleted" });
    expect(left.map((entry) => entry.key)).toEqual([entries[1].key]);
  });

  it("reports a binary key that is not stored", async () => {
    const db = databases.open();

    expect(await deleteUnreadableHistoryEntry(db, new Uint8Array([9]))).toEqual(
      { status: "not-found" },
    );
  });
});
