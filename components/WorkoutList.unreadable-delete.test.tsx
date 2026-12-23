import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  seedDamagedLibrary,
  withoutItems,
} from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

// Feature: unreadable-workout-list, criterion 3: delete.
const databases = testDatabaseFactory("storva-workout-list-delete-test");
const DELETE = "Delete workout that can't be read";
const rest =
  "This can't be undone. Past sessions of this workout stay in your history.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

const named = (name: string) => screen.getByRole("button", { name });
const first = () => named(`${DELETE}, 1 of 2`);
const last = () => named(DELETE);

async function renderList() {
  const db = databases.open();
  const seeded = await seedDamagedLibrary(db);
  const view = render(withAppShell(<WorkoutList />, { db }));
  await screen.findByRole("button", { name: `${DELETE}, 1 of 2` });
  return { db, user: userEvent.setup(), ...seeded, ...view };
}

async function open(
  user: ReturnType<typeof userEvent.setup>,
  button: HTMLElement,
) {
  await user.click(button);
  const dialog = await screen.findByRole("dialog");
  await act(async () => {});
  return dialog;
}

const message = (dialog: Element) => dialog.querySelector("p")!.textContent;
const keys = async (db: ReturnType<typeof databases.open>) =>
  db.workouts.toCollection().primaryKeys();

describe("deleting an unreadable workout", () => {
  it("asks with the name, focus on Cancel; Cancel returns focus", async () => {
    const { db, user } = await renderList();

    const dialog = await open(user, first());

    expect(message(dialog)).toBe(`Delete "Push day"? ${rest}`);
    expect(document.activeElement).toBe(named("Cancel"));

    await user.click(named("Cancel"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(first());
    expect(await db.workouts.count()).toBe(3);
  });

  it("deletes nothing on Escape and returns focus to that button", async () => {
    const { db, user } = await renderList();
    const dialog = await open(user, named(`${DELETE}, 2 of 2`));

    // What a browser fires on Escape in a modal dialog (jsdom has none).
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(named(`${DELETE}, 2 of 2`));
    expect(await db.workouts.count()).toBe(3);
  });

  it("removes each record only, moving focus to the heading then to Legs", async () => {
    const { db, user, legs, unnamedId } = await renderList();
    await open(user, first());

    await user.click(named("Delete"));

    const heading = screen.getByRole("heading", {
      name: "Unreadable workouts",
    });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect((await keys(db)).sort()).toEqual([legs.id, unnamedId].sort());

    const dialog = await open(user, last());
    expect(message(dialog)).toBe(
      `Delete the workout that can't be read? ${rest}`,
    );
    await user.click(named("Delete"));

    const link = screen.getByRole("link", { name: /^Legs/ });
    await waitFor(() => expect(document.activeElement).toBe(link));
    expect(screen.queryByText("Unreadable workouts")).toBeNull();
    expect(await db.workouts.toArray()).toEqual([legs]);
  });

  it("focuses the first of several active workouts, A-Z", async () => {
    const db = databases.open();
    const squat = loadExercise("Squat");
    await db.workouts.bulkAdd([
      storedWorkout("Pull", [squat.id]),
      storedWorkout("Arms", [squat.id]),
      withoutItems("Push day"),
    ]);
    render(withAppShell(<WorkoutList />, { db }));
    const user = userEvent.setup();
    await open(user, await screen.findByRole("button", { name: DELETE }));

    await user.click(named("Delete"));

    const arms = screen.getByRole("link", { name: /^Arms/ });
    await waitFor(() => expect(document.activeElement).toBe(arms));
  });

  it.each([
    ["No workouts yet.", false],
    ["All your workouts are archived.", true],
  ])("focuses %s when no active workout is left", async (text, archived) => {
    const db = databases.open();
    if (archived) {
      await db.workouts.add({
        ...storedWorkout("Legs", [loadExercise("Squat").id]),
        archivedAt: "2026-02-01T00:00:00.000Z",
      });
    }
    await db.workouts.add(withoutItems("Push day"));
    render(withAppShell(<WorkoutList />, { db }));
    const user = userEvent.setup();
    await open(user, await screen.findByRole("button", { name: DELETE }));

    await user.click(named("Delete"));

    const empty = await screen.findByText(text);
    await waitFor(() => expect(document.activeElement).toBe(empty));
  });

  it.each([
    ["the number 5", 5, "5"],
    ["a date", new Date("2026-01-01T00:00:00.000Z"), "z"],
    ["an array", ["a", 1], ["a", "1"]],
  ])("deletes the item under %s only", async (_label, key, other) => {
    const db = databases.open();
    // Same name, so the items are in primary-key order, not insertion order.
    await db.workouts.bulkAdd([
      withoutItems("Push day", other),
      withoutItems("Push day", key),
    ]);
    // `key` sorts first in each case: a number or date before a string, and
    // in arrays of equal length a number item before a string item.
    render(withAppShell(<WorkoutList />, { db }));
    const user = userEvent.setup();
    const stored = await keys(db);
    const position = stored.findIndex(
      (k) => JSON.stringify(k) === JSON.stringify(key),
    );
    await open(
      user,
      await screen.findByRole("button", {
        name: `${DELETE}, ${position + 1} of 2`,
      }),
    );

    await user.click(named("Delete"));

    await screen.findByRole("button", { name: DELETE });
    expect(await keys(db)).toEqual([other]);
  });

  it("deletes once on a double tap", async () => {
    const { db, user } = await renderList();
    await open(user, first());
    const store = spyOnStore("workouts", "delete");
    const confirm = named("Delete");

    // Both taps land before React has re-rendered the button as disabled.
    act(() => {
      fireEvent.click(confirm);
      fireEvent.click(confirm);
    });

    await screen.findByRole("button", { name: DELETE });
    await act(async () => {});
    expect(store.calls).toBe(1);
    expect(await db.workouts.count()).toBe(2);
  });

  it("passes axe with the dialog open", async () => {
    const { container, user } = await renderList();

    await open(user, first());

    expect(await axe(container)).toHaveNoViolations();
  });
});
