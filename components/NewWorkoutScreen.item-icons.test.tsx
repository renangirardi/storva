import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import NewWorkoutScreen from "./NewWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-new-workout-item-icons-test");

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

// workout-form-item-actions-icons, criterion 2 (NewWorkoutScreen).
describe("NewWorkoutScreen item action buttons", () => {
  it("shows the arrow-up, arrow-down and trash icons on an added item", async () => {
    const db = databases.open();
    await db.exercises.add(loadExercise("Bench press"));
    const user = userEvent.setup();
    render(withAppShell(<NewWorkoutScreen />, { db }));

    await user.click(
      await screen.findByRole("button", { name: "Add exercise" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: /^Bench press/ }));
    await user.click(dialog.getByRole("button", { name: "Done" }));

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
