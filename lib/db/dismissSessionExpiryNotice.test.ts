import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { dismissSessionExpiryNotice } from "./dismissSessionExpiryNotice";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "./getSessionExpiryNotice";

const databases = testDatabaseFactory("storva-dismiss-notice-test");

afterEach(() => databases.dispose());

describe("dismissSessionExpiryNotice", () => {
  it("removes only the notice from meta (criterion 19d)", async () => {
    const db = databases.open();
    await db.meta.bulkPut([
      {
        key: SESSION_EXPIRY_NOTICE_META_KEY,
        value: {
          outcome: "discarded",
          workoutName: "Legs",
          startedAt: "2026-11-30T21:05:00.000Z",
        },
      },
      { key: "lastExportAt", value: null },
    ]);

    await dismissSessionExpiryNotice(db);

    expect(await db.meta.toArray()).toEqual([
      { key: "lastExportAt", value: null },
    ]);
  });

  it("is harmless when there is no notice", async () => {
    const db = databases.open();

    await expect(dismissSessionExpiryNotice(db)).resolves.toBeUndefined();
  });
});
