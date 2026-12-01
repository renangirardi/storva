import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import { storedWorkout, workoutSessionRecord } from "@/testing/workoutFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import EditWorkoutScreen from "./EditWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-edit-workout-screen-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const LATER = new Date("2026-05-01T12:00:00.000Z");
const IN_PROGRESS_NOTE =
  "This workout is in progress. Changes apply the next time you start it.";

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderScreen() {
  const db = databases.open(() => LATER);
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await db.exercises.bulkAdd([bench, squat]);
  const pushDay = storedWorkout("Push day", [bench.id, squat.id], {
    plannedSets: [3, 5],
  });
  await db.workouts.add(pushDay);
  setSearchParams(`id=${pushDay.id}`);
  const user = userEvent.setup();
  const view = render(withAppShell(<EditWorkoutScreen />, { db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { db, bench, squat, pushDay, user, ...view };
}

function nameField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
}

describe("EditWorkoutScreen", () => {
  it("opens with the stored name, items in order and planned sets", async () => {
    await renderScreen();

    expect(nameField().value).toBe("Push day");
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Sets for Squat" })
        .value,
    ).toBe("5");
  });

  it("renames keeping id and createdAt and moving updatedAt (criterion 9)", async () => {
    const { db, pushDay, user } = await renderScreen();

    await user.clear(nameField());
    await user.type(nameField(), "Push day (heavy)");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await db.workouts.get(pushDay.id)).toEqual({
      ...pushDay,
      name: "Push day (heavy)",
      updatedAt: LATER.toISOString(),
    });
  });

  it("returns to the list when saving with no changes", async () => {
    const { db, pushDay, user } = await renderScreen();

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("shows Workout not found. with no id (criterion 19)", async () => {
    render(withAppShell(<EditWorkoutScreen />, { db: databases.open() }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
  });

  it("shows Workout not found. once deleted in another window", async () => {
    const { db, pushDay } = await renderScreen();

    await db.workouts.delete(pushDay.id);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
  });

  it("shows the in-progress note and still allows saving (criterion 17)", async () => {
    const { db, pushDay, user } = await renderScreen();

    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", pushDay.id),
    );

    expect(
      (await screen.findByText(IN_PROGRESS_NOTE)).getAttribute("role"),
    ).toBe("status");
    await user.clear(nameField());
    await user.type(nameField(), "Renamed");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect((await db.workouts.get(pushDay.id))?.name).toBe("Renamed");
  });

  describe("a change made in another window that this one has not seen yet", () => {
    // Raw IndexedDB writes bypass Dexie's change tracking, so this window's
    // live queries stay stale, as they do until the other window's change
    // notification arrives. Only the write transaction can catch these.

    it("shows Workout not found. on Save after the workout was deleted elsewhere, and writes nothing", async () => {
      const { db, pushDay, user } = await renderScreen();
      await deleteRawRecord(DATABASE_NAME, "workouts", pushDay.id);
      await user.clear(nameField());
      await user.type(nameField(), "Renamed");

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Workout not found.",
      );
      expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
      expect(await db.workouts.count()).toBe(0);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("shows Workout not found. on Delete after the workout was deleted elsewhere", async () => {
      const { pushDay, user } = await renderScreen();
      await user.click(screen.getByRole("button", { name: "Delete workout" }));
      await screen.findByRole("dialog");
      await deleteRawRecord(DATABASE_NAME, "workouts", pushDay.id);

      await user.click(screen.getByRole("button", { name: "Delete" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Workout not found.",
      );
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("blocks Delete when a session of this workout started elsewhere after the screen loaded", async () => {
      const { db, pushDay, user } = await renderScreen();
      await putRawRecord(DATABASE_NAME, "workout_sessions", {
        id: "s1",
        status: "in-progress",
        workoutId: pushDay.id,
      });

      await user.click(screen.getByRole("button", { name: "Delete workout" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "This workout is in progress. Finish or discard it first.",
      );
      expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    });

    it("refuses a name another window just gave a different workout, and writes nothing", async () => {
      const { db, pushDay, bench, user } = await renderScreen();
      await putRawRecord(DATABASE_NAME, "workouts", {
        ...storedWorkout("Legs", [bench.id]),
      });
      await user.clear(nameField());
      await user.type(nameField(), "LEGS");

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "A workout with this name already exists.",
      );
      expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("refuses an exercise that disappeared elsewhere, focusing its Remove, and writes nothing", async () => {
      const { db, pushDay, squat, user } = await renderScreen();
      await deleteRawRecord(DATABASE_NAME, "exercises", squat.id);

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Remove the missing exercises before saving.",
      );
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Remove Squat" }),
      );
      expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    });
  });

  describe("a stored item whose exercise no longer exists (criterion 20)", () => {
    async function renderWithDanglingItem() {
      const db = databases.open(() => LATER);
      const bench = loadExercise("Bench press");
      await db.exercises.add(bench);
      const legs = storedWorkout("Legs", [fixtureId(), bench.id], {
        plannedSets: [6, 4],
      });
      await db.workouts.add(legs);
      setSearchParams(`id=${legs.id}`);
      const user = userEvent.setup();
      render(withAppShell(<EditWorkoutScreen />, { db }));
      await screen.findByRole("textbox", { name: "Name" });
      return { db, legs, user };
    }

    it("shows a Missing exercise row with its stored Sets and Remove", async () => {
      await renderWithDanglingItem();

      expect(screen.getByText("1. Missing exercise")).toBeTruthy();
      expect(
        screen.getByRole<HTMLInputElement>("textbox", {
          name: "Sets for Missing exercise",
        }).value,
      ).toBe("6");
      expect(
        screen.getByRole("button", { name: "Remove Missing exercise" }),
      ).toBeTruthy();
    });

    it("refuses Save until the row is removed, leaving the record unchanged", async () => {
      const { db, legs, user } = await renderWithDanglingItem();

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect(screen.getByRole("alert").textContent).toBe(
        "Remove the missing exercises before saving.",
      );
      expect(await db.workouts.get(legs.id)).toEqual(legs);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("saves the remaining item, with its id and Sets, once the row is removed", async () => {
      const { db, legs, user } = await renderWithDanglingItem();

      await user.click(
        screen.getByRole("button", { name: "Remove Missing exercise" }),
      );
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
      expect((await db.workouts.get(legs.id))?.items).toEqual([legs.items[1]]);
    });
  });

  describe("live exercise changes (criterion 10a, Edge cases)", () => {
    it("shows changed exercise defaults on the row without touching the workout", async () => {
      const { db, bench, pushDay } = await renderScreen();

      await db.exercises.update(bench.id, {
        measurement: { kind: "load", defaultLoadKg: 20, defaultReps: 5 },
      });

      expect(
        await within(
          screen.getByRole("region", { name: "Exercises" }),
        ).findByText("20 kg x 5 reps · rest 90s"),
      ).toBeTruthy();
      expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    });

    it("shows a renamed exercise on its row without touching the workout", async () => {
      const { db, squat, pushDay } = await renderScreen();

      await db.exercises.update(squat.id, { name: "Back squat" });

      expect(await screen.findByText("2. Back squat")).toBeTruthy();
      expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    });
  });

  it("stores a stepped Sets value for that item only (criterion 10)", async () => {
    const { db, pushDay, user } = await renderScreen();

    await user.click(
      screen.getByRole("button", { name: "More sets for Squat" }),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(
      (await db.workouts.get(pushDay.id))?.items.map((i) => [
        i.id,
        i.plannedSets,
      ]),
    ).toEqual([
      [pushDay.items[0].id, 3],
      [pushDay.items[1].id, 6],
    ]);
  });

  it("writes nothing for an unknown id when other workouts exist (criterion 19)", async () => {
    const db = databases.open();
    const legs = storedWorkout("Legs", [fixtureId()]);
    await db.workouts.add(legs);
    setSearchParams("id=no-such-id");

    render(withAppShell(<EditWorkoutScreen />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    expect(await db.workouts.toArray()).toEqual([legs]);
  });

  it("deletes and returns to the list (criterion 16)", async () => {
    const { db, pushDay, user } = await renderScreen();

    await user.click(screen.getByRole("button", { name: "Delete workout" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await db.workouts.get(pushDay.id)).toBeUndefined();
    // DeleteWorkoutSection keeps its dialog open after a delete; the screen
    // leaving is what stops a later tap from deleting twice.
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(routerPush).toHaveBeenCalledTimes(1);
  });

  describe("two imported workouts with the same name (Brief scope 5, criterion 13)", () => {
    async function renderImportedTwin() {
      const db = databases.open(() => LATER);
      const bench = loadExercise("Bench press");
      await db.exercises.add(bench);
      const legs = storedWorkout("Legs", [bench.id], { plannedSets: [3] });
      const twin = storedWorkout("Legs", [bench.id], { plannedSets: [4] });
      await db.workouts.bulkAdd([legs, twin]);
      setSearchParams(`id=${legs.id}`);
      const user = userEvent.setup();
      render(withAppShell(<EditWorkoutScreen />, { db }));
      await screen.findByRole("textbox", { name: "Name" });
      return { db, legs, twin, user };
    }

    it("saves changed sets when the name is kept as stored", async () => {
      const { db, legs, twin, user } = await renderImportedTwin();

      await user.click(
        screen.getByRole("button", { name: "More sets for Bench press" }),
      );
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
      expect(await db.workouts.get(legs.id)).toEqual({
        ...legs,
        items: [{ ...legs.items[0], plannedSets: 4 }],
        updatedAt: LATER.toISOString(),
      });
      expect(await db.workouts.get(twin.id)).toEqual(twin);
    });

    it("refuses a case-only rename to LEGS and writes nothing", async () => {
      const { db, legs, twin, user } = await renderImportedTwin();
      await user.clear(nameField());
      await user.type(nameField(), "LEGS");

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "A workout with this name already exists.",
      );
      expect(await db.workouts.toArray()).toEqual(
        expect.arrayContaining([legs, twin]),
      );
      expect(await db.workouts.count()).toBe(2);
      expect(routerPush).not.toHaveBeenCalled();
    });
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container, db, pushDay } = await renderScreen();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", pushDay.id),
    );
    await screen.findByText(IN_PROGRESS_NOTE);

    expect(await axe(container)).toHaveNoViolations();
  });
});
