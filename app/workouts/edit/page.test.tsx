import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { storedWorkout } from "@/testing/workoutFixtures";
import EditWorkoutPage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-edit-workout-page-test");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

describe("EditWorkoutPage", () => {
  it("colours its Edit workout title in the Workouts accent (ui-palette-refresh criterion 5)", () => {
    render(withAppShell(<EditWorkoutPage />, { db: databases.open() }));

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Edit workout");
    expect(title.style.color).toBe(toRgb(colors.accentWorkouts));
  });

  it("is titled Edit workout", () => {
    render(withAppShell(<EditWorkoutPage />, { db: databases.open() }));

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["Edit workout"]);
    expect(metadata.title).toBe("Edit workout | storva");
  });

  it.each([
    ["Home", "/"],
    ["Back to workouts", "/workouts"],
  ])("links to %s (criterion 1)", (name, href) => {
    render(withAppShell(<EditWorkoutPage />, { db: databases.open() }));

    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
  });

  it("shows Workout not found. with a Back to workouts link for an unknown id (criterion 19)", async () => {
    setSearchParams("id=no-such-id");

    render(withAppShell(<EditWorkoutPage />, { db: databases.open() }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    expect(
      screen
        .getByRole("link", { name: "Back to workouts" })
        .getAttribute("href"),
    ).toBe("/workouts");
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    const legs = storedWorkout("Legs", [bench.id]);
    await db.workouts.add(legs);
    setSearchParams(`id=${legs.id}`);

    const { container } = render(withAppShell(<EditWorkoutPage />, { db }));
    await screen.findByRole("textbox", { name: "Name" });

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home and Back to workouts in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<EditWorkoutPage />, { db: databases.open() }));

    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to workouts", "/workouts"],
    ]);
  });
});
