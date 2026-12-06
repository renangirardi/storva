import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import EditExercisePage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-edit-exercise-page-test");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

describe("EditExercisePage", () => {
  it("colours its Edit exercise title in the Exercises accent (ui-palette-refresh criterion 5)", () => {
    render(withAppShell(<EditExercisePage />, { db: databases.open() }));

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Edit exercise");
    expect(title.style.color).toBe(toRgb(colors.accentExercises));
  });

  it("is titled Edit exercise", () => {
    render(withAppShell(<EditExercisePage />, { db: databases.open() }));

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["Edit exercise"]);
    expect(metadata.title).toBe("Edit exercise | storva");
  });

  it.each([
    ["Home", "/"],
    ["Back to exercises", "/exercises"],
  ])("links to %s (criterion 1)", (name, href) => {
    render(withAppShell(<EditExercisePage />, { db: databases.open() }));

    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
  });

  it("shows Exercise not found. with a Back to exercises link for an unknown id (criterion 18)", async () => {
    setSearchParams("id=no-such-id");

    render(withAppShell(<EditExercisePage />, { db: databases.open() }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Exercise not found.",
    );
    expect(
      screen
        .getByRole("link", { name: "Back to exercises" })
        .getAttribute("href"),
    ).toBe("/exercises");
  });

  it("shows the edit form for a known id", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    setSearchParams(`id=${bench.id}`);

    render(withAppShell(<EditExercisePage />, { db }));

    expect(
      (await screen.findByRole<HTMLInputElement>("textbox", { name: "Name" }))
        .value,
    ).toBe("Bench press");
  });

  it("has no detectable accessibility violations (criterion 21)", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    setSearchParams(`id=${bench.id}`);

    const { container } = render(withAppShell(<EditExercisePage />, { db }));
    await screen.findByRole("textbox", { name: "Name" });

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home and Back to exercises in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<EditExercisePage />, { db: databases.open() }));

    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to exercises", "/exercises"],
    ]);
  });
});
