import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import NewWorkoutPage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-new-workout-page-test");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

describe("NewWorkoutPage", () => {
  it("colours its New workout title in the Workouts accent (ui-palette-refresh criterion 5)", () => {
    render(withAppShell(<NewWorkoutPage />, { db: databases.open() }));

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("New workout");
    expect(title.style.color).toBe(toRgb(colors.accentWorkouts));
  });

  it("is titled New workout", () => {
    render(withAppShell(<NewWorkoutPage />, { db: databases.open() }));

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["New workout"]);
    expect(metadata.title).toBe("New workout | storva");
  });

  it.each([
    ["Home", "/"],
    ["Back to workouts", "/workouts"],
  ])("links to %s (criterion 1)", (name, href) => {
    render(withAppShell(<NewWorkoutPage />, { db: databases.open() }));

    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const db = databases.open();
    await db.exercises.add(loadExercise("Bench press"));

    const { container } = render(withAppShell(<NewWorkoutPage />, { db }));
    await screen.findByRole("textbox", { name: "Name" });

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home and Back to workouts in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<NewWorkoutPage />, { db: databases.open() }));

    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to workouts", "/workouts"],
    ]);
  });
});
