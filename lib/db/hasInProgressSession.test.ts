import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import {
  hasInProgressSession,
  isInProgressSession,
} from "./hasInProgressSession";
import { StorvaDatabase } from "./storvaDatabase";

const TEST_DATABASE_NAME = "storva-session-test";

let database: StorvaDatabase | undefined;

function createDatabase(): StorvaDatabase {
  database = new StorvaDatabase({ name: TEST_DATABASE_NAME });
  return database;
}

function session(id: string, status: string) {
  return { id, status } as never;
}

afterEach(async () => {
  database?.close();
  database = undefined;
  await Dexie.delete(TEST_DATABASE_NAME);
});

describe("isInProgressSession", () => {
  it("matches a record whose status is in-progress", () => {
    expect(isInProgressSession({ status: "in-progress" })).toBe(true);
  });

  it("does not match a completed session", () => {
    expect(isInProgressSession({ status: "completed" })).toBe(false);
  });

  it("does not match a record without a status", () => {
    expect(isInProgressSession({ id: "s1" })).toBe(false);
  });

  it("does not match a status with different casing", () => {
    expect(isInProgressSession({ status: "In-Progress" })).toBe(false);
  });
});

describe("hasInProgressSession", () => {
  it("is false when there are no sessions", async () => {
    expect(await hasInProgressSession(createDatabase())).toBe(false);
  });

  it("is false when every session is finished", async () => {
    const db = createDatabase();
    await db.workoutSessions.bulkAdd([
      session("s1", "completed"),
      session("s2", "discarded"),
    ]);

    expect(await hasInProgressSession(db)).toBe(false);
  });

  it("is true when one session among others is in progress", async () => {
    const db = createDatabase();
    await db.workoutSessions.bulkAdd([
      session("s1", "completed"),
      session("s2", "in-progress"),
    ]);

    expect(await hasInProgressSession(db)).toBe(true);
  });
});
