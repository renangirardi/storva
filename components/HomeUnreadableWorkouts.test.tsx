import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { startWorkoutSession } from "@/lib/db/startWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { sizing } from "@/styles/tokens";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  button,
  DELETE_UNREADABLE as DELETE,
  findButton,
  headings,
  openDialog,
  renderHome,
} from "@/testing/homeScreen";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { putRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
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

// Feature: unreadable-workout-start, criteria 1 and 6 and the live edge cases.
const DATABASE_NAME = "storva-home-unreadable-workouts-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  const seeded = await seedDamagedLibrary(db);
  return { db, ...seeded };
}

/** Both live reads have answered: the Start list and the section. */
async function renderBoth(db: StorvaDatabase) {
  const view = renderHome(db);
  await findButton("Start, Legs");
  await screen.findByRole("region", { name: "Unreadable workouts" });
  return view;
}

describe("Unreadable workouts on Home (criterion 1)", () => {
  it("lists two items, Push day first, before a Start list of Legs only", async () => {
    const { db } = await setup();
    await renderBoth(db);

    const section = screen.getByRole("region", { name: "Unreadable workouts" });
    const items = within(section).getAllByRole("listitem");

    expect(headings()).toEqual(["Unreadable workouts", "Start a workout"]);
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Push day")).toBeTruthy();
    expect(
      within(section)
        .getAllByRole("button", { name: /can't be read/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual([`${DELETE}, 1 of 2`, `${DELETE}, 2 of 2`]);
    const start = screen.getByRole("region", { name: "Start a workout" });
    expect(within(start).getAllByRole("button")).toEqual([
      button("Start, Legs"),
    ]);
  });

  it("starts Legs beside the damaged workouts", async () => {
    const { db, legs } = await setup();
    const { user } = await renderBoth(db);

    await user.click(button("Start, Legs"));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(await db.workoutSessions.toArray()).toMatchObject([
      { workoutId: legs.id, status: "in-progress" },
    ]);
  });

  it("goes after Workout in progress, with no Start a workout, during a readable session", async () => {
    const { db, legs } = await setup();
    await startWorkoutSession(db, legs.id, STARTED_AT);
    renderHome(db);

    await screen.findByRole("region", { name: "Unreadable workouts" });

    expect(headings()).toEqual(["Workout in progress", "Unreadable workouts"]);
  });

  it("goes between an unreadable session and Start a workout", async () => {
    const { db } = await setup();
    await addRawSessions(db, unreadableRecord());
    await renderBoth(db);

    expect(headings()).toEqual([
      "Workout in progress",
      "Unreadable workouts",
      "Start a workout",
    ]);
  });

  it("has no section when every workout is readable", async () => {
    const db = databases.open();
    const squat = loadExercise("Squat");
    await db.exercises.add(squat);
    await db.workouts.add(storedWorkout("Legs", [squat.id]));
    renderHome(db);

    await findButton("Start, Legs");
    await act(async () => {});

    expect(headings()).toEqual(["Start a workout"]);
  });

  it("keeps the open dialog when another window starts a session, and deletes", async () => {
    const { db, legs, pushDayId } = await setup();
    const { user } = await renderBoth(db);
    const dialog = await openDialog(user, button(`${DELETE}, 1 of 2`));
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await act(() => startWorkoutSession(otherWindow!, legs.id, STARTED_AT));
    await screen.findByRole("heading", { name: "Workout in progress" });
    expect(screen.getByRole("dialog")).toBe(dialog);
    await user.click(button("Delete"));

    await findButton(DELETE);
    expect(await db.workouts.get(pushDayId)).toBeUndefined();
    expect(await db.workouts.count()).toBe(2);
  });
});

describe("Home's unreadable workouts, edge cases", () => {
  it("follows another window damaging, repairing and deleting, without moving focus", async () => {
    const { db, legs } = await setup();
    await renderBoth(db);
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await otherWindow.workouts.put(withoutItems("Legs", legs.id));
    await findButton(`${DELETE}, 3 of 3`);
    expect(screen.getByText("No other workouts.")).toBeTruthy();

    await otherWindow.workouts.put(legs);
    await findButton("Start, Legs");
    await findButton(`${DELETE}, 2 of 2`);

    await otherWindow.workouts
      .filter((workout) => workout.id !== legs.id)
      .delete();
    await waitFor(() => expect(headings()).toEqual(["Start a workout"]));
    expect(document.activeElement).toBe(document.body);
  });

  it("still shows the section when the exercises fail to load", async () => {
    const { db } = await setup();
    const getAll = spyOnStore("exercises", "getAll", () => true);
    const cursor = spyOnStore("exercises", "openCursor", () => true);
    renderHome(db);

    await screen.findByRole("region", { name: "Unreadable workouts" });

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your workouts. Reload storva to try again.",
    );
    expect(getAll.failures + cursor.failures).toBeGreaterThan(0);
  });

  it("has no section when the workouts fail to load", async () => {
    const { db } = await setup();
    const getAll = spyOnStore("workouts", "getAll", () => true);
    const cursor = spyOnStore("workouts", "openCursor", () => true);
    renderHome(db);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your workouts. Reload storva to try again.",
    );

    expect(getAll.failures + cursor.failures).toBeGreaterThan(0);
    expect(headings()).toEqual(["Start a workout"]);
  });
});

describe("accessibility on Home (criterion 6)", () => {
  it("passes axe with the section, with touch-target buttons", async () => {
    const { db } = await setup();
    const { container } = await renderBoth(db);

    expect(await axe(container)).toHaveNoViolations();
    const heights = screen
      .getAllByRole("button")
      .map((b) => parseInt(b.style.minHeight, 10));
    expect(heights).toHaveLength(3);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(sizing.touchTarget);
  });

  it("passes axe with the dialog open", async () => {
    const { db } = await setup();
    const { container, user } = await renderBoth(db);

    await openDialog(user, button(`${DELETE}, 1 of 2`));

    expect(await axe(container)).toHaveNoViolations();
  });

  it("passes axe with the refusal showing in a row", async () => {
    const { db, legs } = await setup();
    const { container, user } = await renderBoth(db);
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...legs,
      createdAt: "yesterday",
    });

    await user.click(button("Start, Legs"));
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });
});
