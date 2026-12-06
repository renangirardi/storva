import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import WorkoutsPage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";
import { expectLeadingActionIcon } from "@/testing/actionIcon";

const databases = testDatabaseFactory("storva-workouts-page-test");

afterEach(() => databases.dispose());

describe("WorkoutsPage", () => {
  it("colours its Workouts title in the Workouts accent (ui-palette-refresh criterion 5)", () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Workouts");
    expect(title.style.color).toBe(toRgb(colors.accentWorkouts));
  });

  it("is titled Workouts", () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["Workouts"]);
    expect(metadata.title).toBe("Workouts | storva");
  });

  it("links Home (criterion 1)", () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("shows No workouts yet. and a New workout link-button (criterion 2)", async () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "New workout" }).getAttribute("href"),
    ).toBe("/workouts/new");
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container } = render(
      withAppShell(<WorkoutsPage />, { db: databases.open() }),
    );
    await screen.findByText("No workouts yet.");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    expectScreenNavIcons([["Home", "/"]]);
  });
});

describe("WorkoutsPage action icon (ui-icons-actions-lists criterion 2)", () => {
  it("puts the add icon first in New workout, keeping its text, name and href", () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    const link = screen.getByRole("link", { name: "New workout" });
    expectLeadingActionIcon(link, "lucide-plus");
    expect(link.textContent).toBe("New workout");
    expect(link.getAttribute("href")).toBe("/workouts/new");
  });

  it("keeps the nav's single Home icon beside the new add icon (edge case: svg counts)", () => {
    render(withAppShell(<WorkoutsPage />, { db: databases.open() }));

    expectScreenNavIcons([["Home", "/"]]);
  });
});
