import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { seedUnreadablePushDay } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import EditWorkoutScreen from "./EditWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-in-workouts, criteria 2, 3 and 6 (picker, axe).
const databases = testDatabaseFactory("storva-edit-workout-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

const button = (name: string) => screen.getByRole("button", { name });
const rowTitles = () =>
  screen.queryAllByText(/^\d+\. /).map((title) => title.textContent);

async function open(db: StorvaDatabase, workoutId: string) {
  setSearchParams(`id=${workoutId}`);
  const view = render(withAppShell(<EditWorkoutScreen />, { db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { ...view, user: userEvent.setup() };
}

async function openPushDay() {
  const db = databases.open();
  const seed = await seedUnreadablePushDay(db);
  return { db, ...seed, ...(await open(db, seed.pushDay.id)) };
}

describe("the rows of Push day on the edit screen (criterion 2)", () => {
  it("opens with the label, the stored Sets, named controls and no defaults", async () => {
    await openPushDay();

    expect(rowTitles()).toEqual(["1. Unreadable exercise", "2. Squat"]);
    const sets = screen.getByRole("textbox", {
      name: "Sets for Unreadable exercise",
    });
    expect((sets as HTMLInputElement).value).toBe("3");
    for (const name of [
      "Move up, Unreadable exercise",
      "Move down, Unreadable exercise",
      "Remove Unreadable exercise",
    ]) {
      expect(button(name)).toBeTruthy();
    }
    const [unreadable, squat] = screen.getAllByRole("listitem");
    expect(unreadable.textContent).not.toMatch(/kg|reps|Rest/);
    expect(squat.textContent).toMatch(/10 kg/);
  });

  it("announces the move of the unreadable row", async () => {
    const { user } = await openPushDay();

    await user.click(button("Move down, Unreadable exercise"));

    expect(
      screen.getByText("Unreadable exercise moved to position 2 of 2."),
    ).toBeTruthy();
    expect(rowTitles()).toEqual(["1. Squat", "2. Unreadable exercise"]);
  });

  it("shows the name again after a repair, and the message stays", async () => {
    const { db, bench, user } = await openPushDay();
    await user.click(button("Save"));
    await screen.findByRole("alert");

    await db.exercises.put(bench);

    await screen.findByText("1. Bench press");
    expect(screen.getByRole("alert").textContent).toBe(
      "Remove the unreadable exercises before saving.",
    );
  });
});

describe("saving Push day with unusable exercises (criterion 3)", () => {
  it("leaves the stored workout when only the name was changed", async () => {
    const { db, pushDay, user } = await openPushDay();
    await user.type(screen.getByRole("textbox", { name: "Name" }), " two");

    await user.click(button("Save"));

    expect(screen.getByRole("alert").textContent).toBe(
      "Remove the unreadable exercises before saving.",
    );
    expect(document.activeElement).toBe(button("Remove Unreadable exercise"));
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("stores Squat only once the unreadable row is removed", async () => {
    const { db, pushDay, user } = await openPushDay();

    await user.click(button("Remove Unreadable exercise"));
    await user.click(button("Save"));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    const stored = await db.workouts.get(pushDay.id);
    expect(stored?.name).toBe("Push day");
    expect(stored?.items).toEqual([pushDay.items[1]]);
  });

  it("reports both kinds, then the missing one that remains", async () => {
    const db = databases.open();
    const { bench, squat } = await seedUnreadablePushDay(db);
    const mixed = storedWorkout("Mixed", [squat.id, bench.id, fixtureId()]);
    await db.workouts.add(mixed);
    const { user } = await open(db, mixed.id);

    await user.click(button("Save"));

    expect(screen.getByRole("alert").textContent).toBe(
      "Remove the missing and unreadable exercises before saving.",
    );
    expect(document.activeElement).toBe(button("Remove Unreadable exercise"));

    await user.click(button("Remove Unreadable exercise"));
    await user.click(button("Save"));

    expect(screen.getByRole("alert").textContent).toBe(
      "Remove the missing exercises before saving.",
    );
    expect(document.activeElement).toBe(button("Remove Missing exercise"));
  });

  it("asks for an exercise when the only one was unreadable", async () => {
    const db = databases.open();
    const { bench } = await seedUnreadablePushDay(db);
    const only = storedWorkout("Only", [bench.id]);
    await db.workouts.add(only);
    const { user } = await open(db, only.id);

    await user.click(button("Remove Unreadable exercise"));
    await user.click(button("Save"));

    expect(screen.getByRole("alert").textContent).toBe(
      "Add at least one exercise.",
    );
    expect(await db.workouts.get(only.id)).toEqual(only);
  });

  it("saves exercises really named like the labels, with their defaults", async () => {
    const db = databases.open();
    const unreadable = loadExercise("Unreadable exercise");
    const missing = loadExercise("Missing exercise");
    await db.exercises.bulkAdd([unreadable, missing]);
    const odd = storedWorkout("Odd", [unreadable.id, missing.id]);
    await db.workouts.add(odd);
    const { user } = await open(db, odd.id);
    for (const row of screen.getAllByRole("listitem")) {
      expect(row.textContent).toMatch(/10 kg/);
    }

    await user.click(button("Save"));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
  });
});

describe("other edge cases on the edit screen", () => {
  it("labels every unreadable row the same, told apart by number", async () => {
    const db = databases.open();
    const { bench } = await seedUnreadablePushDay(db);
    const other = loadExercise("Row");
    await db.table("exercises").add({ ...other, measurement: null });
    const two = storedWorkout("Two", [bench.id, other.id]);
    await db.workouts.add(two);

    await open(db, two.id);

    expect(rowTitles()).toEqual([
      "1. Unreadable exercise",
      "2. Unreadable exercise",
    ]);
  });

  it("turns the row Missing once the record is deleted, message kept", async () => {
    const { db, bench, user } = await openPushDay();
    await user.click(button("Save"));
    await screen.findByRole("alert");

    await db.exercises.delete(bench.id);

    await screen.findByText("1. Missing exercise");
    expect(screen.getByRole("alert").textContent).toBe(
      "Remove the unreadable exercises before saving.",
    );
  });

  it("still archives a workout with an unreadable exercise", async () => {
    const { db, pushDay, user } = await openPushDay();

    await user.click(button("Archive workout"));

    await waitFor(async () =>
      expect((await db.workouts.get(pushDay.id))?.archivedAt).toBeDefined(),
    );
  });
});

describe("the picker and accessibility (criterion 6)", () => {
  it("says No exercises to add. with only an unreadable exercise", async () => {
    const db = databases.open();
    const { bench, squat } = await seedUnreadablePushDay(db);
    await db.exercises.delete(squat.id);
    const only = storedWorkout("Only", [bench.id]);
    await db.workouts.add(only);
    const { user } = await open(db, only.id);

    await user.click(button("Add exercise"));

    const picker = await screen.findByRole("dialog", {
      name: "Add exercises",
    });
    expect(within(picker).getByText("No exercises to add.")).toBeTruthy();
    expect(within(picker).queryByText(/Bench press|Unreadable/)).toBeNull();
  });

  it("has no axe violations, with and without the message", async () => {
    const { container, user } = await openPushDay();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(button("Save"));
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });
});
