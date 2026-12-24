import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { addRawSessions } from "@/testing/sessionFixtures";
import {
  legDay,
  legDayZeroReps,
  pushDay,
  sessionKeys,
  snapshotStores,
} from "@/testing/unreadableHistoryFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import {
  deleteHistoryEntry,
  deleteUnreadableHistoryEntry,
} from "./deleteHistoryEntry";
import { getHistoryEntry } from "./getHistoryEntry";
import { listHistoryEntries } from "./listHistoryEntries";

const databases = testDatabaseFactory("storva-delete-unreadable-history");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function seeded(...records: Record<string, unknown>[]) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  return db;
}

/** jsdom can't store a binary key: see deleteHistoryEntry.binaryKey.test.ts. */
const ODD_KEYS: [string, IDBValidKey][] = [
  ["a number", 5],
  ["a date", new Date(2026, 0, 1)],
  ["an array", ["a", 1]],
  ["empty text", ""],
  ["half a surrogate pair", "\ud800"],
];

describe("unreadable history records under any key (criterion 4)", () => {
  it.each(ODD_KEYS)(
    "lists and deletes a finished and an unknown-status record keyed by %s",
    async (_, key) => {
      for (const record of [
        legDayZeroReps({ id: key }),
        legDay({ id: key, status: "paused" }),
      ]) {
        const db = await seeded(record, { ...pushDay() });

        const entries = await listHistoryEntries(db);
        const damaged = entries.find((entry) => !entry.readable)!;
        const result = await deleteUnreadableHistoryEntry(db, damaged.key);

        expect(entries).toHaveLength(2);
        expect(result).toEqual({ status: "deleted" });
        expect(await db.workoutSessions.count()).toBe(1);
        await databases.dispose();
      }
    },
  );

  it('deletes the number 5 and leaves the text "5"', async () => {
    const db = await seeded(legDay({ id: 5 }), legDayZeroReps({ id: "5" }));

    await deleteUnreadableHistoryEntry(db, 5);

    expect(await sessionKeys(db)).toEqual(["5"]);
  });

  it("changes no other table and no other session", async () => {
    const db = await seeded(legDayZeroReps({ id: 42 }), { ...pushDay() });
    await db.workouts.add(storedWorkout("Legs", []));
    await db.meta.put({ key: "note", value: 1 });
    const before = await snapshotStores(db);

    await deleteUnreadableHistoryEntry(db, 42);

    expect(await snapshotStores(db)).toEqual({
      ...before,
      sessions: before.sessions.filter((s) => (s.id as unknown) !== 42),
    });
  });

  it("keeps a record that can be read by now and says so (criterion 3)", async () => {
    const record = pushDay();
    const db = await seeded({ ...record });

    const result = await deleteUnreadableHistoryEntry(db, record.id);

    expect(result).toEqual({ status: "readable" });
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("reports a record that is already gone", async () => {
    const db = await seeded();

    expect(await deleteUnreadableHistoryEntry(db, 7)).toEqual({
      status: "not-found",
    });
  });

  it.each([
    ["deleteHistoryEntry", deleteHistoryEntry],
    ["deleteUnreadableHistoryEntry", deleteUnreadableHistoryEntry],
  ])("%s keeps a record that is in progress by now", async (_, remove) => {
    const db = await seeded(legDay({ id: 7, status: "in-progress" }));

    expect(await remove(db, 7)).toEqual({ status: "not-found" });
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("does not open the number 42 from the address text 42", async () => {
    const db = await seeded(legDayZeroReps({ id: 42 }));

    expect(await getHistoryEntry(db, "42")).toBeUndefined();
  });
});
