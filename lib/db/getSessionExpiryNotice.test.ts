import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  getSessionExpiryNotice,
  SESSION_EXPIRY_NOTICE_META_KEY,
} from "./getSessionExpiryNotice";

const databases = testDatabaseFactory("storva-expiry-notice-test");

afterEach(() => databases.dispose());

const NOTICE = {
  outcome: "finished" as const,
  workoutName: "Push day",
  startedAt: "2026-11-30T21:05:00.000Z",
};

describe("getSessionExpiryNotice", () => {
  it("is undefined when there is none", async () => {
    expect(await getSessionExpiryNotice(databases.open())).toBeUndefined();
  });

  it("reads the notice stored under sessionExpiryNotice", async () => {
    const db = databases.open();
    await db.meta.put({ key: SESSION_EXPIRY_NOTICE_META_KEY, value: NOTICE });

    expect(SESSION_EXPIRY_NOTICE_META_KEY).toBe("sessionExpiryNotice");
    expect(await getSessionExpiryNotice(db)).toEqual(NOTICE);
  });

  it("reads a malformed value as no notice", async () => {
    const db = databases.open();
    await db.meta.put({
      key: SESSION_EXPIRY_NOTICE_META_KEY,
      value: { outcome: "exploded" },
    });

    expect(await getSessionExpiryNotice(db)).toBeUndefined();
  });
});
