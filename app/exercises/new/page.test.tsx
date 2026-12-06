import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import NewExercisePage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-new-exercise-page-test");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

function renderPage() {
  return render(withAppShell(<NewExercisePage />, { db: databases.open() }));
}

describe("NewExercisePage", () => {
  it("colours its New exercise title in the Exercises accent (ui-palette-refresh criterion 5)", () => {
    renderPage();

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("New exercise");
    expect(title.style.color).toBe(toRgb(colors.accentExercises));
  });

  it("is titled New exercise", () => {
    renderPage();

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["New exercise"]);
    expect(metadata.title).toBe("New exercise | storva");
  });

  it.each([
    ["Home", "/"],
    ["Back to exercises", "/exercises"],
  ])("links to %s (criterion 1)", (name, href) => {
    renderPage();

    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
  });

  it("shows the create form", async () => {
    renderPage();

    expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("has no detectable accessibility violations (criterion 21)", async () => {
    const { container } = renderPage();
    await screen.findByRole("button", { name: "Save" });

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home and Back to exercises in the screen nav (ui-icons-navigation criterion 4)", () => {
    renderPage();

    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to exercises", "/exercises"],
    ]);
  });
});
