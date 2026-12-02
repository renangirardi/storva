import { afterEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  seedPushDaySession,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import { readInProgressSession } from "./readInProgressSession";

const databases = testDatabaseFactory("storva-read-session-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("readInProgressSession", () => {
  it("reads the session as stored now", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);

    expect(await readInProgressSession(db, session.id)).toEqual(session);
  });

  it("is undefined when the session is gone", async () => {
    expect(await readInProgressSession(databases.open(), "x")).toBeUndefined();
  });

  it("is undefined when the session is finished", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    await db.workoutSessions.put({
      ...session,
      status: "finished",
      finishedAt: session.startedAt,
    });

    expect(await readInProgressSession(db, session.id)).toBeUndefined();
  });

  it("throws for a record that can't be read", async () => {
    const db = databases.open();
    await addRawSessions(db, unreadableRecord({ id: "a" }));

    await expect(readInProgressSession(db, "a")).rejects.toBeInstanceOf(
      ZodError,
    );
  });

  it("rejects when the database read fails", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    const gets = spyOnStore("workout_sessions", "get", () => true);

    await expect(readInProgressSession(db, session.id)).rejects.toThrow();
    expect(gets.failures).toBe(1);
  });
});
