import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addRawSessions,
  seedPushDaySession,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import { getInProgressSessions } from "./getInProgressSessions";

const databases = testDatabaseFactory("storva-get-sessions-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("getInProgressSessions", () => {
  it("is empty with no sessions", async () => {
    expect(await getInProgressSessions(databases.open())).toEqual({
      readable: undefined,
      unreadable: [],
    });
  });

  // Fixture ids start with 0; "!" sorts before them all and "~" after.
  it.each(["!", "~"])(
    "finds the readable session beside an unreadable one with id %s (criterion 24g)",
    async (id) => {
      const db = databases.open();
      const { session } = await seedPushDaySession(db);
      await addRawSessions(db, unreadableRecord({ id, workoutName: "Legs" }));

      expect(await getInProgressSessions(db)).toEqual({
        readable: session,
        unreadable: [{ key: id, workoutName: "Legs" }],
      });
    },
  );

  it("takes the first of two readable sessions in key order", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    await db.workoutSessions.add({
      ...session,
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    });

    expect((await getInProgressSessions(db)).readable).toEqual(session);
  });

  it("lists unreadable records in key order,with their keys unchanged", async () => {
    const db = databases.open();
    await addRawSessions(
      db,
      unreadableRecord({ id: "b" }),
      unreadableRecord({ id: "a" }),
      unreadableRecord({ id: 5 }),
    );

    const { unreadable } = await getInProgressSessions(db);

    expect(unreadable.map(({ key }) => key)).toEqual([5, "a", "b"]);
  });

  it("ignores a malformed record that is not in progress", async () => {
    const db = databases.open();
    await addRawSessions(
      db,
      unreadableRecord({ status: "finished" }),
      unreadableRecord({ status: "completed" }),
    );

    expect((await getInProgressSessions(db)).unreadable).toEqual([]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("rejects when the read itself fails (criterion 24b)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    const openCursor = vi
      .spyOn(IDBObjectStore.prototype, "openCursor")
      .mockImplementation(() => {
        throw new DOMException("Read failed", "UnknownError");
      });

    await expect(getInProgressSessions(db)).rejects.toThrow();
    expect(openCursor).toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });
});
