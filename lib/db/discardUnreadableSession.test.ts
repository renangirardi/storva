import type { IndexableType } from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  deleteRawRecord,
  putRawRecord,
  readRawDatabase,
} from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  seedPushDaySession,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import { discardUnreadableSession } from "./discardUnreadableSession";
import { getInProgressSessions } from "./getInProgressSessions";
import { StorvaDatabase } from "./storvaDatabase";

const DATABASE_NAME = "storva-discard-unreadable-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function storedSessions(): Promise<unknown[]> {
  return (await readRawDatabase(DATABASE_NAME)).stores.workout_sessions;
}

describe("discardUnreadableSession", () => {
  it("deletes only that record (criterion 24c)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    await db.meta.put({ key: "lastExportAt", value: "x" });
    await addRawSessions(
      db,
      unreadableRecord({ id: "a" }),
      unreadableRecord({ id: "b" }),
      unreadableRecord({ id: "c", status: "finished" }),
    );
    const before = await readRawDatabase(DATABASE_NAME);

    expect(await discardUnreadableSession(db, "a")).toEqual({
      status: "discarded",
    });

    expect(await readRawDatabase(DATABASE_NAME)).toEqual({
      ...before,
      stores: {
        ...before.stores,
        workout_sessions: before.stores.workout_sessions.filter(
          (record) => (record as { id: unknown }).id !== "a",
        ),
      },
    });
  });

  describe("a record that changed before the discard ran (criterion 24d)", () => {
    it("deletes nothing when it is gone", async () => {
      const db = databases.open();
      const kept = unreadableRecord({ id: "b" });
      await addRawSessions(db, unreadableRecord({ id: "a" }), kept);
      await deleteRawRecord(DATABASE_NAME, "workout_sessions", "a");

      expect(await discardUnreadableSession(db, "a")).toEqual({
        status: "not-unreadable",
      });
      expect(await storedSessions()).toEqual([kept]);
    });

    it("keeps it when another window finished it", async () => {
      const db = databases.open();
      await addRawSessions(db, unreadableRecord({ id: "a" }));
      const finished = unreadableRecord({ id: "a", status: "finished" });
      await putRawRecord(DATABASE_NAME, "workout_sessions", finished);

      expect(await discardUnreadableSession(db, "a")).toEqual({
        status: "not-unreadable",
      });
      expect(await storedSessions()).toEqual([finished]);
    });

    it("keeps it when it has become readable", async () => {
      const db = databases.open();
      const { session } = await seedPushDaySession(db);
      await db.workoutSessions.clear();
      await addRawSessions(db, unreadableRecord({ id: session.id }));
      await putRawRecord(DATABASE_NAME, "workout_sessions", { ...session });

      expect(await discardUnreadableSession(db, session.id)).toEqual({
        status: "not-unreadable",
      });
      expect(await storedSessions()).toEqual([session]);
    });

    it("discards once when two windows discard at the same time", async () => {
      const db = databases.open();
      await addRawSessions(db, unreadableRecord({ id: "a" }));
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      const results = await Promise.all([
        discardUnreadableSession(db, "a"),
        discardUnreadableSession(otherWindow, "a"),
      ]);

      expect(results.map(({ status }) => status).sort()).toEqual([
        "discarded",
        "not-unreadable",
      ]);
    });
  });

  it("rejects and keeps the record when the delete fails (criterion 24d)", async () => {
    const db = databases.open();
    const record = unreadableRecord({ id: "a" });
    await addRawSessions(db, record);
    const fail = () => {
      throw new DOMException("Disk failure", "UnknownError");
    };
    const deletes = vi
      .spyOn(IDBObjectStore.prototype, "delete")
      .mockImplementation(fail);

    await expect(discardUnreadableSession(db, "a")).rejects.toThrow();

    expect(deletes).toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await storedSessions()).toEqual([record]);
  });

  describe("stored keys of any type (criterion 24j)", () => {
    it.each<[string, IDBValidKey, IDBValidKey]>([
      ["the number 5, not the string", 5, "5"],
      ["the string 5, not the number", "5", 5],
    ])("discards %s", async (_label, key, other) => {
      const db = databases.open();
      const kept = unreadableRecord({ id: other });
      await addRawSessions(db, unreadableRecord({ id: key }), kept);

      await discardUnreadableSession(db, key as IndexableType);

      expect(await storedSessions()).toEqual([kept]);
    });

    it.each<[string, unknown]>([
      ["an empty string", ""],
      ["a non-UUID string", "not a uuid"],
      ["zero", 0],
      ["a negative number", -1.5],
      ["a date", new Date(2026, 10, 30)],
      ["an array", ["a", 5]],
      ["an empty array", []],
    ])("discards a record whose id is %s", async (_label, id) => {
      const db = databases.open();
      await addRawSessions(db, unreadableRecord({ id }));
      const [{ key }] = (await getInProgressSessions(db)).unreadable;

      expect(await discardUnreadableSession(db, key)).toEqual({
        status: "discarded",
      });
      expect(await storedSessions()).toEqual([]);
    });
  });
});
