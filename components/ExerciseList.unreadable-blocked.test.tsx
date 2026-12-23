import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  deleteRawRecord,
  putRawRecord,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import { sessionOf } from "@/testing/sessionFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import ExerciseList from "./ExerciseList";

// Feature: unreadable-exercise-list, criterion 4: blocked, changed or failed.
const DATABASE_NAME = "storva-exercise-list-blocked-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const BUTTON = "Delete exercise that can't be read";
const WORKOUTS =
  "This exercise is used by these workouts: Push day. Remove it from them first.";
const LABEL = 'It shows there as "Unreadable exercise".';
const SESSION =
  "This exercise is part of the workout in progress. Finish or discard that workout first.";
const FAILED = "Couldn't delete the exercise. Try again.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

type Seed = (db: StorvaDatabase, bench: Exercise) => Promise<unknown>;

const usedByPushDay: Seed = (db, bench) =>
  db.workouts.add(storedWorkout("Push day", [bench.id]));

/** A workout in progress whose saved workout is gone, so only it blocks. */
const inProgress: Seed = (db, bench) =>
  db.workoutSessions.add(sessionOf(storedWorkout("Legs", [bench.id]), [bench]));

async function renderList(seed?: Seed) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const record = withNullMeasurement(bench);
  await addRawExercises(db, record);
  await seed?.(db, bench);
  const user = userEvent.setup();
  render(withAppShell(<ExerciseList />, { db }));
  const button = await screen.findByRole("button", { name: BUTTON });
  return { db, bench, record, user, button };
}

async function alertLines(): Promise<(string | null)[]> {
  const alert = await screen.findByRole("alert");
  await act(async () => {});
  return Array.from(alert.querySelectorAll("p"), (line) => line.textContent);
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: BUTTON }));
  await screen.findByRole("dialog");
}

async function confirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("a blocked delete of an unreadable exercise", () => {
  it.each([
    ["the workout Push day", usedByPushDay, [WORKOUTS, LABEL]],
    [
      "an archived workout",
      (db: StorvaDatabase, bench: Exercise) =>
        db.workouts.add({
          ...storedWorkout("Push day", [bench.id]),
          archivedAt: "2026-02-01T00:00:00.000Z",
        }),
      [WORKOUTS, LABEL],
    ],
    ["the workout in progress only", inProgress, [SESSION]],
  ])(
    "opens no dialog and deletes nothing when %s uses it",
    async (_who, seed, lines) => {
      const { db, record, user, button } = await renderList(seed);

      await user.click(button);

      expect(await alertLines()).toEqual(lines);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await db.exercises.toArray()).toEqual([record]);
    },
  );
});

describe("changes while the dialog is open", () => {
  it("deletes nothing when Push day starts using it, and says why", async () => {
    const { db, bench, record, user } = await renderList();
    await openDialog(user);
    await usedByPushDay(db, bench);

    await confirm(user);

    expect(await alertLines()).toEqual([WORKOUTS, LABEL]);
    expect(await db.exercises.toArray()).toEqual([record]);
  });

  it("keeps a record that became readable before this window heard of it", async () => {
    const { db, bench, user } = await renderList();
    await openDialog(user);
    await putRawRecord(DATABASE_NAME, "exercises", { ...bench });

    await confirm(user);

    expect(await db.exercises.toArray()).toEqual([bench]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("drops the item and its dialog once the repair reaches this window", async () => {
    const { db, bench } = await renderList();
    await openDialog(userEvent.setup());

    await db.exercises.put(bench);

    expect(await screen.findByRole("link", { name: /Bench/ })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the dialog when the record is already gone, then follows", async () => {
    const { db, bench, user } = await renderList();
    await openDialog(user);
    await deleteRawRecord(DATABASE_NAME, "exercises", bench.id);

    await confirm(user);
    expect(screen.queryByRole("alert")).toBeNull();
    // The change notification the other window's delete would send.
    await db.exercises.delete(bench.id);

    const empty = await screen.findByText("No exercises yet.");
    await waitFor(() => expect(document.activeElement).toBe(empty));
  });
});

describe("a failed delete", () => {
  it("keeps the record, says so, and can be tried again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, record, user } = await renderList();
    await openDialog(user);
    const store = spyOnStore("exercises", "delete", () => true);

    await confirm(user);

    expect(await alertLines()).toEqual([FAILED]);
    expect(store.failures).toBe(1);
    vi.restoreAllMocks();
    expect(await db.exercises.toArray()).toEqual([record]);

    await openDialog(user);
    expect(screen.queryByRole("alert")).toBeNull();
    await confirm(user);
    expect(await screen.findByText("No exercises yet.")).toBeTruthy();
  });

  it("says so when the blocker check cannot read the database", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user, button } = await renderList();
    vi.spyOn(db.workouts, "filter").mockImplementation(() => {
      throw new Error("Read failed");
    });

    await user.click(button);

    expect(await alertLines()).toEqual([FAILED]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
