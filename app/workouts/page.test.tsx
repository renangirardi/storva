import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import WorkoutsPage, { metadata } from "./page";

const databases = testDatabaseFactory("storva-workouts-page-test");

afterEach(() => databases.dispose());

describe("WorkoutsPage", () => {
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
});
