import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import ExercisesPage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";
import { expectLeadingActionIcon } from "@/testing/actionIcon";

const databases = testDatabaseFactory("storva-exercises-page-test");

afterEach(() => databases.dispose());

async function renderPage(empty = true) {
  const db = databases.open();
  if (!empty) {
    await db.exercises.add(loadExercise("Bench press"));
  }
  return render(withAppShell(<ExercisesPage />, { db }));
}

describe("ExercisesPage", () => {
  it("colours its Exercises title in the Exercises accent (ui-palette-refresh criterion 5)", async () => {
    await renderPage();

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Exercises");
    expect(title.style.color).toBe(toRgb(colors.accentExercises));
  });

  it("is titled Exercises", async () => {
    await renderPage();

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["Exercises"]);
    expect(metadata.title).toBe("Exercises | storva");
  });

  it("links back to Home (criterion 1)", async () => {
    await renderPage();

    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("shows the empty state with a New exercise link-button (criterion 2)", async () => {
    await renderPage();

    expect(await screen.findByText("No exercises yet.")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "New exercise" }).getAttribute("href"),
    ).toBe("/exercises/new");
  });

  it("keeps the New exercise link-button when exercises exist", async () => {
    await renderPage(false);

    await screen.findByText("Bench press");
    expect(screen.getByRole("link", { name: "New exercise" })).toBeTruthy();
  });

  it("has no detectable accessibility violations (criterion 21)", async () => {
    const { container } = await renderPage(false);
    await screen.findByText("Bench press");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home in the screen nav (ui-icons-navigation criterion 4)", async () => {
    await renderPage();

    expectScreenNavIcons([["Home", "/"]]);
  });
});

describe("ExercisesPage action icon (ui-icons-actions-lists criterion 2)", () => {
  it("puts the add icon first in New exercise, keeping its text, name and href", async () => {
    await renderPage();

    const link = screen.getByRole("link", { name: "New exercise" });
    expectLeadingActionIcon(link, "lucide-plus");
    expect(link.textContent).toBe("New exercise");
    expect(link.getAttribute("href")).toBe("/exercises/new");
  });

  it("keeps the nav's single Home icon beside the new add icon (edge case: svg counts)", async () => {
    await renderPage();

    expectScreenNavIcons([["Home", "/"]]);
    expect(
      screen
        .getByRole("link", { name: "New exercise" })
        .querySelectorAll("svg"),
    ).toHaveLength(1);
  });
});
