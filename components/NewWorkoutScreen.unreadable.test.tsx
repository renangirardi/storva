import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import NewWorkoutScreen from "./NewWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-in-workouts, criterion 2 on /workouts/new.
const databases = testDatabaseFactory("storva-new-workout-unreadable-test");
const NEEDS_ONE = "You need at least one exercise to build a workout.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

const button = (name: string) => screen.getByRole("button", { name });

describe("NewWorkoutScreen with unreadable exercises", () => {
  it("relabels a row damaged in another window, keeping Sets and the rest", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    const squat = loadExercise("Squat");
    await db.exercises.bulkAdd([bench, squat]);
    const user = userEvent.setup();
    render(withAppShell(<NewWorkoutScreen />, { db }));
    const name = await screen.findByRole("textbox", { name: "Name" });
    await user.type(name, "Push day");
    await user.click(button("Add exercise"));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: /^Bench press/ }));
    await user.click(dialog.getByRole("button", { name: /^Squat/ }));
    await user.click(dialog.getByRole("button", { name: "Done" }));
    const sets = screen.getByRole("textbox", { name: "Sets for Bench press" });
    await user.clear(sets);
    await user.type(sets, "5");

    await db.table("exercises").put(withNullMeasurement(bench));

    await screen.findByText("1. Unreadable exercise");
    const relabelled = screen.getByRole("textbox", {
      name: "Sets for Unreadable exercise",
    }) as HTMLInputElement;
    expect(relabelled.value).toBe("5");
    expect((name as HTMLInputElement).value).toBe("Push day");
    expect(screen.getByText("2. Squat")).toBeTruthy();
  });

  it("offers Go to exercises when the only exercise is unreadable", async () => {
    const db = databases.open();
    await addRawExercises(db, withNullMeasurement(loadExercise("Bench press")));

    render(withAppShell(<NewWorkoutScreen />, { db }));

    await screen.findByText(NEEDS_ONE);
    expect(screen.getByRole("link", { name: "Go to exercises" })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("gives way when the last readable exercise is damaged while open", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    render(withAppShell(<NewWorkoutScreen />, { db }));
    await screen.findByRole("textbox", { name: "Name" });

    await db.table("exercises").put(withNullMeasurement(bench));

    await screen.findByText(NEEDS_ONE);
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
