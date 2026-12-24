import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import {
  addRawSessions,
  localTime,
  seedPushDaySession,
} from "@/testing/sessionFixtures";
import { listHistoryEntries } from "./listHistoryEntries";

const databases = testDatabaseFactory("storva-list-history-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("listHistoryEntries (workout-history scope items 3 and 6)", () => {
  it("is empty with no records (criterion 2)", async () => {
    expect(await listHistoryEntries(databases.open())).toEqual([]);
  });

  it("lists finished records only, newest first (criteria 3, 4)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    const older = historyPushDay({ startedAt: localTime(2026, 10, 29, 18, 0) });
    const newer = historyPushDay({ startedAt: localTime(2026, 10, 30, 18, 0) });
    await db.workoutSessions.bulkAdd([older.session, newer.session]);

    const entries = await listHistoryEntries(db);

    expect(entries.map((entry) => entry.readable && entry.session.id)).toEqual([
      newer.session.id,
      older.session.id,
    ]);
  });

  it("lists all 200 of 200 finished records (criterion 8)", async () => {
    const db = databases.open();
    const sessions = Array.from(
      { length: 200 },
      (_, day) =>
        historyPushDay({ startedAt: localTime(2026, 0, 1 + day, 9, 0) })
          .session,
    );
    await db.workoutSessions.bulkAdd(sessions);

    expect(await listHistoryEntries(db)).toHaveLength(200);
  });

  it("lists an unreadable finished record in place and logs it once (criterion 20)", async () => {
    const db = databases.open();
    const readable = historyPushDay({
      startedAt: localTime(2026, 10, 29, 18, 0),
    }).session;
    await db.workoutSessions.add(readable);
    const startedAt = localTime(2026, 10, 30, 18, 0).toISOString();
    await addRawSessions(db, {
      id: "broken",
      status: "finished",
      workoutName: "Legs",
      startedAt,
      exercises: 3,
    });

    const entries = await listHistoryEntries(db);
    await listHistoryEntries(db);

    expect(entries).toEqual([
      {
        readable: false,
        key: "broken",
        details: { workoutName: "Legs", startedAt },
        issuePaths: expect.arrayContaining(["exercises"]),
      },
      { readable: true, key: readable.id, session: readable },
    ]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("rejects when the read fails, rather than listing nothing", async () => {
    const db = databases.open();
    vi.spyOn(db.workoutSessions, "filter").mockImplementation(() => {
      throw new Error("read failed");
    });

    await expect(listHistoryEntries(db)).rejects.toThrow("read failed");
  });
});

describe("listHistoryEntries edge cases (workout-history)", () => {
  it("lists a finished record with an offset timestamp as unreadable, with its paths logged (scope items 1 and 6: stored timestamps are Z only)", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await addRawSessions(db, {
      ...session,
      startedAt: "2026-11-30T18:05:00+01:00",
    });

    const entries = await listHistoryEntries(db);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ readable: false, key: session.id });
    expect(!entries[0].readable && entries[0].issuePaths).toEqual([
      "startedAt",
    ]);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("lists a record whose status is neither in-progress nor finished as unreadable (edge case: status neither value)", async () => {
    const db = databases.open();
    await addRawSessions(db, { id: "odd", status: "abandoned" });

    const entries = await listHistoryEntries(db);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ readable: false, key: "odd" });
  });

  it("writes nothing to any table while listing (criterion 19)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    await db.workoutSessions.add(historyPushDay().session);
    await addRawSessions(db, { id: "broken", status: "finished" });
    const snapshot = () =>
      Promise.all(db.tables.map((table) => table.toArray()));
    const before = await snapshot();

    await listHistoryEntries(db);

    expect(await snapshot()).toEqual(before);
  });
});
