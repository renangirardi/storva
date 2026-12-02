import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import { getInProgressSession } from "./getInProgressSession";

const databases = testDatabaseFactory("storva-get-session-test");

afterEach(() => databases.dispose());

describe("getInProgressSession", () => {
  it("is undefined with no sessions", async () => {
    expect(await getInProgressSession(databases.open())).toBeUndefined();
  });

  it("returns the in-progress session", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);

    expect(await getInProgressSession(db)).toEqual(session);
  });

  it("ignores a finished session", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    await db.workoutSessions.update(session.id, {
      status: "finished",
      finishedAt: "2026-11-30T21:00:00.000Z",
    });

    expect(await getInProgressSession(db)).toBeUndefined();
  });

  it("skips a malformed in-progress record rather than handing it out", async () => {
    const db = databases.open();
    await db.workoutSessions.add({ id: "s1", status: "in-progress" } as never);

    expect(await getInProgressSession(db)).toBeUndefined();
  });
});
