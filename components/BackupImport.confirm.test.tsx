import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { backupData, backupFile, writeDamaged } from "@/testing/backupFixtures";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  findReplaceButton,
  importButton,
  jsonFile,
  renderImport,
  replaceButton,
} from "@/testing/importScreen";
import {
  localTime,
  sessionOf,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import { snapshotStores } from "@/testing/unreadableHistoryFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";

const databases = testDatabaseFactory("storva-import-confirm");
const zone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

const QUESTION =
  "Replace all data on this device with this backup? This can't be undone.";
const MADE_ON = "Backup made on 24 Dec 2026, 22:30.";
const EMPTY_LINE =
  "This backup has no exercises, workouts or training sessions.";
const DEVICE_LINE =
  "The workout in progress on this device will be lost, or go back to how it was in the backup.";
const FILE_LINE =
  "A workout in progress in the backup is from an earlier day. storva will finish it, or " +
  "discard it if no set is done.";
const COUNTS = [
  "Exercises: 3 now, 2 in the backup",
  "Workouts: 1 now, 2 in the backup",
  "Training sessions: 1 now, 2 in the backup",
  "Muscle groups: 11 now, 1 in the backup",
];

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  process.env.TZ = zone;
  await databases.dispose();
});

/** Criterion 2's device: 11 groups, 3 exercises (one unreadable), 1, 1. */
async function seedDevice() {
  const db = databases.open();
  const bench = loadExercise("Device bench");
  const squat = loadExercise("Device squat");
  const workout = storedWorkout("Device day", [bench.id]);
  await db.exercises.bulkAdd([bench, squat]);
  await db.workouts.add(workout);
  await db.workoutSessions.add(sessionOf(workout, [bench], new Date()));
  await writeDamaged(db, "exercises", { id: "unreadable" });
  return db;
}

/**
 * The device clock is `today`, in Sao Paulo. The fixture's workout in progress
 * started on 2 Dec 2026.
 */
async function choose(today: number, data = () => backupData(), seed = true) {
  process.env.TZ = "America/Sao_Paulo";
  setDeviceClock(localTime(2026, 11, today, 12));
  expect(new Date().getTimezoneOffset()).toBe(180);
  const db = seed ? await seedDevice() : databases.open();
  const file = jsonFile(backupFile(data()));
  const before = await snapshotStores(db);
  const view = renderImport(db);
  await view.user.upload(view.input, file);
  await findReplaceButton();
  return { db, file, before, ...view };
}

const lines = () =>
  [...screen.getByRole("dialog").querySelectorAll("p, li")].map(
    (element) => element.textContent,
  );

describe("the confirmation (data-import criterion 2)", () => {
  it("shows the date, both counts and both warnings, focused on Cancel", async () => {
    const { db, before } = await choose(3);

    expect(lines()).toEqual([
      QUESTION,
      MADE_ON,
      ...COUNTS,
      DEVICE_LINE,
      FILE_LINE,
    ]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancel" }),
    );
    expect(await snapshotStores(db)).toEqual(before);
  });

  it("does not warn of the file's workout on the day it started", async () => {
    await choose(2);

    expect(lines()).toEqual([QUESTION, MADE_ON, ...COUNTS, DEVICE_LINE]);
  });

  it("says a file with only muscle groups has nothing trained", async () => {
    const onlyGroups = () => ({
      ...backupData(),
      exercises: [],
      workouts: [],
      workoutSessions: [],
    });

    await choose(3, onlyGroups, false);

    expect(lines()).toEqual([
      QUESTION,
      MADE_ON,
      "Exercises: 0 now, 0 in the backup",
      "Workouts: 0 now, 0 in the backup",
      "Training sessions: 0 now, 0 in the backup",
      "Muscle groups: 11 now, 1 in the backup",
      EMPTY_LINE,
    ]);
  });

  it("warns of a workout in progress on the device that can't be read", async () => {
    const db = databases.open();
    await writeDamaged(db, "workout_sessions", {
      id: 7,
      status: "in-progress",
    });
    const view = renderImport(db);

    await view.user.upload(view.input, jsonFile(backupFile()));
    await findReplaceButton();

    expect(lines()).toContain("Training sessions: 1 now, 2 in the backup");
    expect(lines()).toContain(DEVICE_LINE);
  });

  it.each([
    [
      "Cancel",
      () => fireEvent.click(screen.getByRole("button", { name: "Cancel" })),
    ],
    [
      "Escape",
      () =>
        fireEvent(
          screen.getByRole("dialog"),
          new Event("cancel", { cancelable: true }),
        ),
    ],
  ])(
    "imports nothing on %s, then takes the same file again",
    async (_, leave) => {
      const { db, file, before, user, input } = await choose(3);

      leave();

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(document.activeElement).toBe(importButton());
      expect(await snapshotStores(db)).toEqual(before);
      await user.upload(input, file);
      await findReplaceButton();
      expect(replaceButton()).toBeTruthy();
    },
  );

  it("changes nothing when the picker is closed without a file", async () => {
    const db = await seedDevice();
    const before = await snapshotStores(db);
    const { input } = renderImport(db);

    fireEvent(input, new Event("cancel", { bubbles: true }));
    fireEvent.change(input, { target: { files: [] } });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(importButton().getAttribute("aria-disabled")).toBe("false");
    expect(await snapshotStores(db)).toEqual(before);
  });

  it("shows a backup date in the future as it is, and no names from the file", async () => {
    const db = databases.open();
    const data = backupData();
    data.exercises[0].name = "<img src=x>";
    const view = renderImport(db);

    await view.user.upload(
      view.input,
      jsonFile({
        ...backupFile(data),
        exportedAt: "2099-01-02T12:00:00.000Z",
      }),
    );
    await findReplaceButton();

    expect(screen.getByRole("dialog").textContent).toContain("2 Jan 2099");
    expect(screen.getByRole("dialog").textContent).not.toContain("<img");
  });
});
