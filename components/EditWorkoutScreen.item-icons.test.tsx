import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { storedWorkout } from "@/testing/workoutFixtures";
import EditWorkoutScreen from "./EditWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-edit-workout-item-icons-test");

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

// workout-form-item-actions-icons, criterion 2 (EditWorkoutScreen).
describe("EditWorkoutScreen item action buttons", () => {
  it("shows the arrow-up, arrow-down and trash icons on a stored item", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    const workout = storedWorkout("Push day", [bench.id]);
    await db.workouts.add(workout);
    setSearchParams(`id=${workout.id}`);
    render(withAppShell(<EditWorkoutScreen />, { db }));

    await screen.findByRole("textbox", { name: "Name" });
    for (const [name, icon] of [
      ["Move up, Bench press", "lucide-arrow-up"],
      ["Move down, Bench press", "lucide-arrow-down"],
      ["Remove Bench press", "lucide-trash-2"],
    ]) {
      const button = screen.getByRole("button", { name });
      expect(button.textContent).toBe("");
      expect(button.children).toHaveLength(1);
      expect(button.children[0].classList.contains(icon)).toBe(true);
    }
  });
});
