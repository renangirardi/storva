import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { addRawSessions, seedPushDaySession } from "@/testing/sessionFixtures";
import { getHistoryEntry } from "./getHistoryEntry";

const databases = testDatabaseFactory("storva-get-history-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("getHistoryEntry (workout-history scope items 4-6)", () => {
  it("returns a readable finished record", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);

    expect(await getHistoryEntry(db, session.id)).toEqual({
      readable: true,
      key: session.id,
      session,
    });
  });

  it("is undefined for an unknown id or an in-progress record (criterion 16)", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);

    expect(await getHistoryEntry(db, "unknown")).toBeUndefined();
    expect(await getHistoryEntry(db, session.id)).toBeUndefined();
  });

  it("returns safe details for an unreadable finished record", async () => {
    const db = databases.open();
    await addRawSessions(db, { id: "broken", status: "finished" });

    expect(await getHistoryEntry(db, "broken")).toMatchObject({
      readable: false,
      key: "broken",
      details: {},
    });
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});

describe("getHistoryEntry reads only (workout-history criterion 19)", () => {
  it("writes nothing to any table while reading a detail (criterion 19)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);
    const snapshot = () =>
      Promise.all(db.tables.map((table) => table.toArray()));
    const before = await snapshot();

    await getHistoryEntry(db, session.id);
    await getHistoryEntry(db, "unknown");

    expect(await snapshot()).toEqual(before);
  });
});
