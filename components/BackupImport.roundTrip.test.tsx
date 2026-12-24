import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "@/lib/db/getSessionExpiryNotice";
import { updateExercise } from "@/lib/db/updateExercise";
import { updateWorkout } from "@/lib/db/updateWorkout";
import {
  backupData,
  backupFile,
  storedData,
  writeDamaged,
} from "@/testing/backupFixtures";
import {
  exportButton,
  renderBackupSection,
  STARTED_TEXT,
} from "@/testing/backupScreen";
import { readBlob, spyOnDownloads } from "@/testing/downloadSpy";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  findReplaceButton,
  importButton,
  jsonFile,
  renderImport,
  SUCCESS_TEXT,
} from "@/testing/importScreen";
import { storedWorkout } from "@/testing/workoutFixtures";

const sources = testDatabaseFactory("storva-import-source");
const targets = testDatabaseFactory("storva-import-target");
const LATER = "2026-06-07T08:09:10.000Z";
let downloads: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  downloads = spyOnDownloads();
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  downloads.restore();
  await sources.dispose();
  await targets.dispose();
});

/** Every kind of field a record can carry, with two different timestamps. */
async function seedSource() {
  const db = sources.open();
  const data = backupData();
  data.exercises[0].updatedAt = LATER;
  Object.assign(data.workoutSessions[0], { finishedBy: "expiry" });
  await db.muscleGroups.clear();
  await db.exercises.bulkAdd(data.exercises);
  await db.workouts.bulkAdd(data.workouts);
  await db.workoutSessions.bulkAdd(data.workoutSessions);
  await db.muscleGroups.bulkAdd(data.muscleGroups);
  return db;
}

async function exportText(db: StorvaDatabase) {
  renderBackupSection(db);
  await userEvent.setup().click(exportButton());
  await screen.findByText(STARTED_TEXT);
  const text = await readBlob(downloads.downloads[0].blob);
  cleanup();
  return text;
}

async function seedTarget() {
  const db = targets.open();
  const squat = loadExercise("Squat");
  await db.exercises.add(squat);
  await db.workouts.add(storedWorkout("Leg day", [squat.id]));
  const stores = [
    "exercises",
    "workouts",
    "workout_sessions",
    "muscle_groups",
  ] as const;
  for (const store of stores) {
    for (const id of ["text key", 5, new Date(0)]) {
      await writeDamaged(db, store, { id });
    }
  }
  await db.meta.put({ key: "lastExportAt", value: LATER });
  await db.meta.put({
    key: SESSION_EXPIRY_NOTICE_META_KEY,
    value: {
      outcome: "discarded",
      workoutName: "Arms",
      startedAt: LATER,
    },
  });
  return db;
}

async function importText(db: StorvaDatabase, text: string) {
  const view = renderImport(db);
  await view.user.upload(view.input, jsonFile(text));
  await view.user.click(await findReplaceButton());
  await screen.findByText(/^Backup imported\./);
  return view;
}

describe("the round trip (data-import criterion 3)", () => {
  it("gives the exported four stores, leaves meta and calls no network", async () => {
    const source = await seedSource();
    const exported = await storedData(source);
    const text = await exportText(source);
    const target = await seedTarget();
    const meta = await target.meta.toArray();
    expect(await target.exercises.count()).toBe(4);
    const fetch = vi.spyOn(globalThis, "fetch");
    const xhr = vi.spyOn(XMLHttpRequest.prototype, "send");
    const beacon = vi.fn();
    vi.stubGlobal("navigator", { sendBeacon: beacon });

    await importText(target, text);

    expect(await storedData(target)).toEqual(exported);
    expect(await target.meta.toArray()).toEqual(meta);
    expect(screen.getByText(/^Backup imported\./).textContent).toBe(
      SUCCESS_TEXT,
    );
    expect(document.activeElement).toBe(importButton());
    expect(fetch).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
  });

  it("leaves four empty stores and seeds no group from four empty arrays", async () => {
    const db = await seedTarget();
    const empty = {
      exercises: [],
      workouts: [],
      workoutSessions: [],
      muscleGroups: [],
    };

    await importText(db, JSON.stringify(backupFile(empty)));

    db.close();
    const reopened = targets.open();
    expect(await storedData(reopened)).toEqual(empty);
  });

  /** Two `Bench press`, two `Push day`, a missing link and unknown fields. */
  function oddData() {
    const data = backupData();
    const [bench, running] = data.exercises;
    const [pushDay, oldDay] = data.workouts;
    return {
      ...data,
      exercises: [
        { ...bench, colour: "red" },
        { ...running, ...bench, id: running.id },
      ],
      workouts: [
        {
          ...pushDay,
          items: [{ ...pushDay.items[0], exerciseId: fixtureId() }],
        },
        { ...oldDay, name: pushDay.name },
      ],
    };
  }

  it("accepts repeated names and missing links, and drops unknown fields", async () => {
    const db = targets.open();
    const data = oddData();

    await importText(db, JSON.stringify({ ...backupFile(data), extra: 1 }));

    const stored = await storedData(db);
    expect(stored.exercises.map(({ name }) => name)).toEqual([
      "Bench press",
      "Bench press",
    ]);
    expect(stored.workouts).toHaveLength(2);
    expect(JSON.stringify(stored)).not.toContain("colour");
  });

  it("lets a repeated workout be edited; a repeated exercise needs a new name", async () => {
    const db = targets.open();
    const data = backupData();
    const [bench, running] = data.exercises;
    const [pushDay, oldDay] = data.workouts;
    const second = { ...running, name: bench.name };
    const twin = { ...oldDay, name: pushDay.name };
    const file = backupFile({
      ...data,
      exercises: [bench, second],
      workouts: [pushDay, twin],
    });
    await importText(db, JSON.stringify(file));

    const workout = await updateWorkout(db, twin.id, {
      name: twin.name,
      items: twin.items,
    });
    const exercise = await updateExercise(db, second.id, {
      name: second.name,
      measurement: second.measurement,
      defaultRestSec: second.defaultRestSec,
      muscleGroupIds: data.muscleGroups.map(({ id }) => id),
    });

    expect(workout.status).toBe("updated");
    expect(exercise.status).toBe("duplicate-name");
  });
});
