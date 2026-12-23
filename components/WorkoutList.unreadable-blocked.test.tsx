import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  deleteRawRecord,
  putRawRecord,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import { sessionOf } from "@/testing/sessionFixtures";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout, workoutSessionRecord } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

// Feature: unreadable-workout-list, criterion 4: blocked, changed or failed.
const DATABASE_NAME = "storva-workout-list-blocked-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const DELETE = "Delete workout that can't be read";
const IN_PROGRESS = "This workout is in progress. Finish or discard it first.";
const FAILED = "Couldn't delete the workout. Try again.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

const named = (name: string) => screen.getByRole("button", { name });
const button = () => named(DELETE);

/** `Legs` and `Push day` without `items`. */
async function renderList() {
  const db = databases.open();
  const squat = loadExercise("Squat");
  await db.exercises.add(squat);
  const legs = storedWorkout("Legs", [squat.id]);
  const pushDay = storedWorkout("Push day", [squat.id]);
  const damaged = withoutItems("Push day", pushDay.id);
  await db.workouts.bulkAdd([legs, damaged]);
  const view = render(withAppShell(<WorkoutList />, { db }));
  await screen.findByRole("button", { name: DELETE });
  const user = userEvent.setup();
  return { db, squat, legs, pushDay, user, ...view };
}

type View = Awaited<ReturnType<typeof renderList>>;

const readableSession = ({ pushDay, squat }: View) =>
  sessionOf(pushDay, [squat]);
const unreadableSession = ({ pushDay }: View) =>
  workoutSessionRecord("s", "in-progress", pushDay.id);

async function openDialog({ user }: View) {
  await user.click(button());
  await screen.findByRole("dialog");
  await act(async () => {});
}

async function confirm({ user }: View) {
  await user.click(named("Delete"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await act(async () => {});
}

const alertText = async () => (await screen.findByRole("alert")).textContent;

const stored = async ({ db, pushDay }: View) => db.workouts.get(pushDay.id);

describe("an unreadable workout in progress", () => {
  it.each([
    ["a readable session", readableSession],
    ["a session that can't be read", unreadableSession],
  ])(
    "is kept with %s, and deletable once it is discarded",
    async (_label, session) => {
      const view = await renderList();
      await view.db.workoutSessions.add(session(view) as never);

      await view.user.click(button());

      expect(await alertText()).toBe(IN_PROGRESS);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await stored(view)).toBeDefined();
      expect(await axe(view.container)).toHaveNoViolations();

      await view.db.workoutSessions.clear();
      await openDialog(view);
      expect(screen.queryByRole("alert")).toBeNull();
      await confirm(view);
      await waitFor(async () => expect(await stored(view)).toBeUndefined());
    },
  );

  it("deletes nothing when the session starts with the dialog open", async () => {
    const view = await renderList();
    await openDialog(view);
    await view.db.workoutSessions.add(readableSession(view) as never);

    await confirm(view);

    expect(await alertText()).toBe(IN_PROGRESS);
    expect(document.activeElement).toBe(button());
    expect(await stored(view)).toBeDefined();
  });
});

describe("a record that changed with the dialog open", () => {
  it("is kept when readable before this window heard of it", async () => {
    const view = await renderList();
    await openDialog(view);
    await putRawRecord(DATABASE_NAME, "workouts", { ...view.pushDay });

    await confirm(view);

    expect(await stored(view)).toEqual(view.pushDay);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(button());

    // The change notification the other window's write would send.
    await view.db.workouts.put(view.pushDay);

    const link = await screen.findByRole("link", { name: /^Legs/ });
    await screen.findByRole("link", { name: /^Push day/ });
    await waitFor(() => expect(document.activeElement).toBe(link));
  });

  it("closes the dialog with no error when already deleted", async () => {
    const view = await renderList();
    await openDialog(view);
    await deleteRawRecord(DATABASE_NAME, "workouts", view.pushDay.id);

    await confirm(view);

    expect(screen.queryByRole("alert")).toBeNull();
    await view.db.workouts.delete(view.pushDay.id);
    const link = screen.getByRole("link", { name: /^Legs/ });
    await waitFor(() => expect(document.activeElement).toBe(link));
    expect(screen.queryByText("Unreadable workouts")).toBeNull();
  });

  it.each([
    ["removed", (v: View) => v.db.workouts.delete(v.pushDay.id), 1],
    ["repaired", (v: View) => v.db.workouts.put(v.pushDay), 2],
  ])(
    "drops the dialog and focuses Legs' link when %s live",
    async (_label, change, rows) => {
      const view = await renderList();
      await openDialog(view);

      await change(view);

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole("link", { name: /^Legs/ }),
        ),
      );
      expect(screen.getAllByRole("link")).toHaveLength(rows);
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it("focuses the heading when another item is left", async () => {
    const view = await renderList();
    await openDialog(view);
    await view.db.workouts.add(withoutItems("Zed"));
    await screen.findByText("Zed");

    await view.db.workouts.delete(view.pushDay.id);

    const heading = screen.getByRole("heading", {
      name: "Unreadable workouts",
    });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it("moves no focus when removed with no dialog open", async () => {
    const view = await renderList();

    await view.db.workouts.delete(view.pushDay.id);

    await waitFor(() =>
      expect(screen.queryByText("Unreadable workouts")).toBeNull(),
    );
    await act(async () => {});
    expect(document.activeElement).toBe(document.body);
  });
});

describe("a failed delete of an unreadable workout", () => {
  it("keeps the record, logs the error name and can be tried again", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await renderList();
    await openDialog(view);
    const store = spyOnStore("workouts", "delete", () => true);

    await confirm(view);

    expect(await alertText()).toBe(FAILED);
    expect(store.failures).toBe(1);
    expect(document.activeElement).toBe(button());
    expect(error).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(error.mock.calls[0][0]));
    expect(line.message).toBe("Deleting a workout failed");
    expect(Object.keys(line.context)).toEqual(["errorName"]);
    expect(await axe(view.container)).toHaveNoViolations();
    vi.restoreAllMocks();
    expect(await stored(view)).toBeDefined();

    await openDialog(view);
    expect(screen.queryByRole("alert")).toBeNull();
    await confirm(view);
    await waitFor(async () => expect(await stored(view)).toBeUndefined());
  });

  it("says so, with no dialog, when the in-progress check cannot read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await renderList();
    const cursor = spyOnStore("workout_sessions", "openCursor", () => true);

    await view.user.click(button());

    expect(await alertText()).toBe(FAILED);
    expect(cursor.failures).toBeGreaterThan(0);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
