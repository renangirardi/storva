import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { editWorkoutSession } from "@/lib/db/editWorkoutSession";
import { expireWorkoutSession } from "@/lib/db/expireWorkoutSession";
import { updateWorkout } from "@/lib/db/updateWorkout";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import {
  backupData,
  backupFile,
  seedBackupDatabase,
} from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { renderHome } from "@/testing/homeScreen";
import {
  findReplaceButton,
  jsonFile,
  renderImport,
} from "@/testing/importScreen";
import {
  localTime,
  sessionOf,
  setDeviceClock,
  withEntry,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-import-after");
// The fixture's workout in progress started on 2 Dec 2026.
const SAME_DAY = localTime(2026, 11, 2, 20);
const NEXT_DAY = localTime(2026, 11, 3, 9);

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function importData(data = backupData()) {
  const db = databases.open();
  const view = renderImport(db);
  await view.user.upload(view.input, jsonFile(backupFile(data)));
  await view.user.click(await findReplaceButton());
  await screen.findByText(/^Backup imported\./);
  cleanup();
  return { db, data };
}

/** The fixture's data, its workout in progress with the first set done. */
function withOneSetDone() {
  const data = backupData();
  const session = data.workoutSessions[1] as InProgressSession;
  const [first, ...rest] = session.exercises[0].sets;
  data.workoutSessions[1] = withEntry(session, 0, {
    sets: [{ ...first, done: true }, ...rest],
  });
  return data;
}

const status = async (db: ReturnType<typeof databases.open>, id: string) =>
  (await db.workoutSessions.get(id))?.status;

describe("workouts in progress after an import (data-import criterion 5)", () => {
  it("offers Resume on Home for a workout started today", async () => {
    setDeviceClock(SAME_DAY);
    const { db } = await importData();

    renderHome(db);

    expect(await screen.findByRole("link", { name: "Resume" })).toBeTruthy();
  });

  it.each([
    ["finishes it", withOneSetDone, "finished"],
    ["discards it when no set is done", backupData, undefined],
  ])(
    "keeps an earlier day's workout in progress until a check %s",
    async (_, data, after) => {
      setDeviceClock(NEXT_DAY);
      const { db, data: imported } = await importData(data());
      const { id } = imported.workoutSessions[1];
      expect(await status(db, id)).toBe("in-progress");

      const result = await expireWorkoutSession(db, new Date());

      expect(result.status).toBe("expired");
      expect(await status(db, id)).toBe(after);
    },
  );

  it("restores several and ends old ones one per check", async () => {
    setDeviceClock(NEXT_DAY);
    const data = backupData();
    const older = sessionOf(data.workouts[0], data.exercises, SAME_DAY);
    data.workoutSessions.push(older);
    const { db } = await importData(data);
    const inProgress = async () =>
      (await db.workoutSessions.toArray()).filter(
        (session) => session.status === "in-progress",
      ).length;
    expect(await inProgress()).toBe(2);

    await expireWorkoutSession(db, new Date());

    expect(await inProgress()).toBe(1);
  });

  it("refuses an edit to a workout the import removed", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);
    const removed = (await db.workouts.toArray())[0];
    const session = (await db.workoutSessions.toArray()).find(
      ({ status }) => status === "in-progress",
    ) as InProgressSession;
    const data = backupData();
    const view = renderImport(db);
    await view.user.upload(view.input, jsonFile(backupFile(data)));
    await view.user.click(await findReplaceButton());
    await screen.findByText(/^Backup imported\./);

    const result = await updateWorkout(db, removed.id, {
      name: "Renamed",
      items: storedWorkout("Renamed", [data.exercises[0].id]).items,
    });
    const set = await editWorkoutSession(db, session.id, {
      type: "add-set",
      exerciseId: session.exercises[0].exerciseId,
    });

    expect(result.status).toBe("not-found");
    expect(set.status).toBe("not-in-progress");
    expect(await db.workouts.count()).toBe(data.workouts.length);
    expect(await db.workouts.get(removed.id)).toBeUndefined();
    expect(await db.workoutSessions.get(session.id)).toBeUndefined();
  });
});
