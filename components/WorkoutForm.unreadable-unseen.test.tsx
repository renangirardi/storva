import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import { damageExercise } from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import EditWorkoutScreen from "./EditWorkoutScreen";
import NewWorkoutScreen from "./NewWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-in-workouts, criterion 4: damage by a raw write,
// which the live list does not see, so only the write's own check can find it.
const DATABASE_NAME = "storva-workout-form-unseen-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const UNREADABLE = "Remove the unreadable exercises before saving.";
const BOTH = "Remove the missing and unreadable exercises before saving.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

const button = (name: string) => screen.getByRole("button", { name });
const damage = { measurement: null };

async function seeded() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await db.exercises.bulkAdd([bench, squat]);
  return { db, bench, squat, user: userEvent.setup() };
}

/** `/workouts/new` with `names` typed as `Push day` and picked in order. */
async function renderNew(names: readonly string[]) {
  const seed = await seeded();
  render(withAppShell(<NewWorkoutScreen />, { db: seed.db }));
  const { user } = seed;
  await user.type(
    await screen.findByRole("textbox", { name: "Name" }),
    "Push day",
  );
  await user.click(button("Add exercise"));
  const dialog = within(screen.getByRole("dialog"));
  for (const name of names) {
    await user.click(
      dialog.getByRole("button", { name: new RegExp(`^${name}`) }),
    );
  }
  await user.click(dialog.getByRole("button", { name: "Done" }));
  return seed;
}

async function renderEdit(
  order: readonly ["Bench", "Squat"] | readonly ["Squat", "Bench"] = [
    "Bench",
    "Squat",
  ],
) {
  const seed = await seeded();
  const ids = { Bench: seed.bench.id, Squat: seed.squat.id };
  const pushDay = storedWorkout(
    "Push day",
    order.map((key) => ids[key]),
  );
  await seed.db.workouts.add(pushDay);
  setSearchParams(`id=${pushDay.id}`);
  render(withAppShell(<EditWorkoutScreen />, { db: seed.db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { ...seed, pushDay };
}

async function refused(message: string, focused: string) {
  expect((await screen.findByRole("alert")).textContent).toBe(message);
  // The row keeps its name: the live list is still behind, so the refusal
  // came from the write and not from the form's own validation.
  expect(screen.getByText(/^\d\. Bench press$/)).toBeTruthy();
  expect(document.activeElement).toBe(button(focused));
  expect(routerPush).not.toHaveBeenCalled();
}

describe("damage this window has not seen (criterion 4)", () => {
  it("stores no workout on /workouts/new and focuses Remove Bench press", async () => {
    const { db, bench, user } = await renderNew(["Bench press", "Squat"]);
    await damageExercise(db, bench.id, damage);

    await user.click(button("Save"));

    await refused(UNREADABLE, "Remove Bench press");
    expect(await db.workouts.count()).toBe(0);
  });

  it("leaves the stored workout on edit, with nothing changed", async () => {
    const { db, bench, pushDay, user } = await renderEdit();
    await damageExercise(db, bench.id, damage);

    await user.click(button("Save"));

    await refused(UNREADABLE, "Remove Bench press");
    expect(await db.workouts.toArray()).toEqual([pushDay]);
  });

  it("leaves the stored workout on edit, with the name changed", async () => {
    const { db, bench, pushDay, user } = await renderEdit();
    await user.type(screen.getByRole("textbox", { name: "Name" }), " two");
    await damageExercise(db, bench.id, damage);

    await user.click(button("Save"));

    await refused(UNREADABLE, "Remove Bench press");
    expect(await db.workouts.toArray()).toEqual([pushDay]);
  });

  it.each([
    [["Bench press", "Squat"], "Remove Bench press"],
    [["Squat", "Bench press"], "Remove Squat"],
  ])(
    "says both and focuses the first row on /workouts/new with %j",
    async (names, focused) => {
      const { db, bench, squat, user } = await renderNew(names);
      await damageExercise(db, bench.id, damage);
      await deleteRawRecord(DATABASE_NAME, "exercises", squat.id);

      await user.click(button("Save"));

      await refused(BOTH, focused);
      expect(await db.workouts.count()).toBe(0);
    },
  );

  it.each([
    [["Bench", "Squat"] as const, "Remove Bench press"],
    [["Squat", "Bench"] as const, "Remove Squat"],
  ])(
    "says both and focuses the first row on edit with %j",
    async (order, focused) => {
      const { db, bench, squat, pushDay, user } = await renderEdit(order);
      await damageExercise(db, bench.id, damage);
      await deleteRawRecord(DATABASE_NAME, "exercises", squat.id);

      await user.click(button("Save"));

      await refused(BOTH, focused);
      expect(await db.workouts.toArray()).toEqual([pushDay]);
    },
  );

  it("keeps the message when the row label catches up", async () => {
    const { db, bench, user } = await renderEdit();
    const record = await damageExercise(db, bench.id, damage);
    await user.click(button("Save"));
    await refused(UNREADABLE, "Remove Bench press");

    // The other window's change notification arrives.
    await db.table("exercises").put(record);

    await screen.findByText("1. Unreadable exercise");
    expect(screen.getByRole("alert").textContent).toBe(UNREADABLE);
  });

  it("logs one warn over two refused saves, without name or id", async () => {
    const { db, bench, user } = await renderEdit();
    await damageExercise(db, bench.id, damage);
    await user.click(button("Save"));
    await refused(UNREADABLE, "Remove Bench press");

    await user.click(button("Save"));
    await waitFor(() =>
      expect((button("Save") as HTMLButtonElement).disabled).toBe(false),
    );
    await refused(UNREADABLE, "Remove Bench press");

    const lines = vi.mocked(console.warn).mock.calls.map(([line]) => line);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toEqual({
      timestamp: expect.any(String),
      level: "warn",
      message: "Exercise can't be read",
      context: { issuePaths: ["measurement"] },
    });
    expect(lines[0]).not.toContain("Bench");
    expect(lines[0]).not.toContain(bench.id);
  });

  it("shows the duplicate name before the unreadable exercise", async () => {
    const { db, bench, squat, user } = await renderNew(["Bench press"]);
    await damageExercise(db, bench.id, damage);
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...storedWorkout("Push day", [squat.id]),
    });

    await user.click(button("Save"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "A workout with this name already exists.",
    );
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Name" }),
    );
    expect(await db.workouts.count()).toBe(1);
  });
});
