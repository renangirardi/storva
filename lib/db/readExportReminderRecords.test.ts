import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { localTime } from "@/testing/sessionFixtures";
import { readExportReminderRecords } from "./readExportReminderRecords";
import type { StorvaDatabase } from "./storvaDatabase";

const databases = testDatabaseFactory("storva-read-export-reminder");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

/** A finished session of the given December day, 18:00 to 19:00. */
function finishedOn(day: number) {
  return historyPushDay({
    startedAt: localTime(2026, 11, day, 18),
    finishedAt: localTime(2026, 11, day, 19),
  }).session;
}

const finishedAtOf = (day: number) =>
  localTime(2026, 11, day, 19).toISOString();

/** Newer than 20 Dec: in progress, unreadable and of status "paused". */
async function addSkipped(db: StorvaDatabase) {
  const running: Record<string, unknown> = {
    ...finishedOn(21),
    status: "in-progress",
  };
  delete running.finishedAt;
  delete running.finishedBy;
  const unreadable = { ...finishedOn(22), exercises: "damaged" };
  const paused = { ...finishedOn(23), status: "paused" };
  await db.workoutSessions.bulkAdd([running, unreadable, paused] as never);
}

function watchConsole() {
  return (["log", "info", "warn", "error"] as const).map((method) =>
    vi.spyOn(console, method),
  );
}

describe("readExportReminderRecords (criterion 2: latest finished workout)", () => {
  it("returns the 20 Dec finish, skipping newer sessions, and logs nothing", async () => {
    const db = databases.open();
    await db.workoutSessions.add(finishedOn(20));
    await addSkipped(db);
    const consoles = watchConsole();

    const records = await readExportReminderRecords(db);

    expect(records.latestFinishedAt).toBe(finishedAtOf(20));
    for (const spy of consoles) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("returns no finish with only in-progress, unreadable and paused sessions", async () => {
    const db = databases.open();
    await addSkipped(db);
    const consoles = watchConsole();

    const records = await readExportReminderRecords(db);

    expect(records.latestFinishedAt).toBeUndefined();
    for (const spy of consoles) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("goes by the latest start, whatever order the sessions were written in", async () => {
    const db = databases.open();
    for (const day of [12, 18, 5]) {
      await db.workoutSessions.add(finishedOn(day));
    }

    const records = await readExportReminderRecords(db);

    expect(records.latestFinishedAt).toBe(finishedAtOf(18));
  });

  it("returns nothing from an empty database", async () => {
    const records = await readExportReminderRecords(databases.open());

    expect(records).toEqual({
      lastExportAt: undefined,
      dismissedAt: undefined,
      latestFinishedAt: undefined,
    });
  });

  it("passes both meta values on as stored, even malformed ones", async () => {
    const db = databases.open();
    await db.meta.bulkPut([
      { key: "lastExportAt", value: 5 },
      { key: "exportReminderDismissedAt", value: "x" },
    ]);

    const records = await readExportReminderRecords(db);

    expect(records).toMatchObject({ lastExportAt: 5, dismissedAt: "x" });
  });
});
