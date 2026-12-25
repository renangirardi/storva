import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startWorkoutSession } from "@/lib/db/startWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  button,
  DELETE_UNREADABLE as DELETE,
  findButton,
  h2,
  headings,
  openDialog,
  renderHome,
} from "@/testing/homeScreen";
import {
  deleteRawRecord,
  putRawRecord,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  SAME_DAY,
  setDeviceClock,
  STARTED_AT,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import {
  seedDamagedLibrary,
  withoutItems,
} from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-start, criterion 3: delete and focus on Home.
const DATABASE_NAME = "storva-home-delete-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

const first = () => button(`${DELETE}, 1 of 2`);

const focusOn = (name: string) =>
  waitFor(() => expect(document.activeElement).toBe(h2(name)));

async function setup() {
  const db = databases.open();
  const seeded = await seedDamagedLibrary(db);
  return { db, ...seeded };
}

async function renderTwo(db: StorvaDatabase) {
  const view = renderHome(db);
  await findButton(`${DELETE}, 1 of 2`);
  return view;
}

type User = ReturnType<typeof renderHome>["user"];

async function deleteVia(user: User, trigger: HTMLElement) {
  await openDialog(user, trigger);
  await user.click(button("Delete"));
}

describe("deleting an unreadable workout on Home (criterion 3)", () => {
  it("removes that record only and focuses Unreadable workouts, then Start a workout", async () => {
    const { db, legs, unnamedId } = await setup();
    const { user } = await renderTwo(db);

    await deleteVia(user, first());
    await focusOn("Unreadable workouts");
    expect((await db.workouts.toCollection().primaryKeys()).sort()).toEqual(
      [legs.id, unnamedId].sort(),
    );

    await deleteVia(user, button(DELETE));
    await focusOn("Start a workout");
    expect(headings()).toEqual(["Start a workout"]);
    expect(await db.workouts.toArray()).toEqual([legs]);
  });

  it.each([
    ["nothing else is stored", false],
    ["only an archived workout is left", true],
  ])("focuses Start a workout when %s", async (_case, archived) => {
    const db = databases.open();
    if (archived) {
      await db.workouts.add({
        ...storedWorkout("Legs", [loadExercise("Squat").id]),
        archivedAt: "2026-02-01T00:00:00.000Z",
      });
    }
    await db.workouts.add(withoutItems("Push day"));
    const { user } = renderHome(db);

    await deleteVia(user, await findButton(DELETE));

    await focusOn("Start a workout");
  });

  it("focuses Workout in progress after the last delete during a readable session", async () => {
    const { db, legs } = await setup();
    await startWorkoutSession(db, legs.id, STARTED_AT);
    const { user } = await renderTwo(db);

    await deleteVia(user, first());
    await focusOn("Unreadable workouts");
    await deleteVia(user, button(DELETE));

    await focusOn("Workout in progress");
    expect(headings()).toEqual(["Workout in progress"]);
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("focuses Start a workout, past an unreadable session that stays", async () => {
    const db = databases.open();
    await db.workouts.add(withoutItems("Push day"));
    await addRawSessions(db, unreadableRecord());
    const { user } = renderHome(db);

    await deleteVia(user, await findButton(DELETE));

    await focusOn("Start a workout");
    expect(headings()).toEqual(["Workout in progress", "Start a workout"]);
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it.each(["Cancel", "Escape"])(
    "deletes nothing on %s and returns focus to the button",
    async (way) => {
      const { db } = await setup();
      const { user } = await renderTwo(db);
      const dialog = await openDialog(user, first());

      if (way === "Cancel") {
        await user.click(button("Cancel"));
      } else {
        // What a browser fires on Escape in a modal dialog (jsdom has none).
        fireEvent(dialog, new Event("cancel", { cancelable: true }));
      }

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(first());
      expect(await db.workouts.count()).toBe(3);
    },
  );

  it("keeps the record and focus on the button when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = await setup();
    const { user } = await renderTwo(db);
    await openDialog(user, first());
    const store = spyOnStore("workouts", "delete", () => true);

    await user.click(button("Delete"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the workout. Try again.",
    );
    expect(store.failures).toBe(1);
    // The dialog closes in an effect, which can run after the alert shows.
    await waitFor(() => expect(document.activeElement).toBe(first()));
    expect(await db.workouts.count()).toBe(3);
  });

  it.each(["gone", "readable"])(
    "moves focus on once a record found %s leaves the section",
    async (found) => {
      const db = databases.open();
      const pushDay = storedWorkout("Push day", [loadExercise("Squat").id]);
      await db.workouts.add(withoutItems("Push day", pushDay.id));
      const { user } = renderHome(db);
      await openDialog(user, await findButton(DELETE));
      // Changed without telling this window's live reads, so the item stays.
      if (found === "gone") {
        await deleteRawRecord(DATABASE_NAME, "workouts", pushDay.id);
      } else {
        await putRawRecord(DATABASE_NAME, "workouts", { ...pushDay });
      }

      await user.click(button("Delete"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      // The late notification of the other window's change.
      await act(async () => {
        if (found === "gone") {
          await db.workouts.delete(pushDay.id);
        } else {
          await db.workouts.put(pushDay);
        }
      });

      await focusOn("Start a workout");
      expect(await db.workouts.count()).toBe(found === "gone" ? 0 : 1);
    },
  );

  it.each(["removes", "repairs"])(
    "moves focus on when another window %s it with the dialog open",
    async (action) => {
      const { db, pushDayId, squat } = await setup();
      const { user } = await renderTwo(db);
      await openDialog(user, first());
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      await act(async () => {
        if (action === "removes") {
          await otherWindow!.workouts.delete(pushDayId);
        } else {
          await otherWindow!.workouts.put(
            storedWorkout("Push day", [squat.id], { id: pushDayId }),
          );
        }
      });

      await focusOn("Unreadable workouts");
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );
});
