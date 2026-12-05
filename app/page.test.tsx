import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  PERSISTENCE_WARNING_TEXT,
  persistenceStateFor,
  withAppShell,
} from "@/testing/appShellContext";
import { colors, sizing } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import HomePage from "./page";

describe("HomePage", () => {
  describe("area accents on the Main nav (ui-palette-refresh criterion 4)", () => {
    it("keeps the four links in order with their hrefs, each named by its label alone", () => {
      render(<HomePage />);

      const links = within(
        screen.getByRole("navigation", { name: "Main" }),
      ).getAllByRole("link");

      expect(
        links.map((link) => [link.textContent, link.getAttribute("href")]),
      ).toEqual([
        ["Workouts", "/workouts"],
        ["Exercises", "/exercises"],
        ["History", "/history"],
        ["Settings", "/settings"],
      ]);
      for (const label of ["Workouts", "Exercises", "History", "Settings"]) {
        expect(screen.getByRole("link", { name: label })).toBeTruthy();
      }
    });

    it.each([
      ["Workouts", colors.accentWorkouts],
      ["Exercises", colors.accentExercises],
      ["History", colors.accentHistory],
      ["Settings", colors.accentSettings],
    ])(
      "draws %s as a surface row with its area accent on the left edge",
      (label, accent) => {
        render(<HomePage />);

        const { style } = screen.getByRole("link", { name: label });

        expect(style.backgroundColor).toBe(toRgb(colors.surface));
        expect(style.borderLeftWidth).toBe(`${sizing.accentBar}px`);
        expect(style.borderLeftStyle).toBe("solid");
        expect(style.borderLeftColor).toBe(toRgb(accent));
        expect(style.color).toBe(toRgb(colors.text));
        expect(parseFloat(style.minHeight)).toBeGreaterThanOrEqual(
          sizing.touchTarget,
        );
      },
    );

    it("gives each link a different accent", () => {
      render(<HomePage />);

      const edges = within(screen.getByRole("navigation", { name: "Main" }))
        .getAllByRole("link")
        .map((link) => link.style.borderLeftColor);

      expect(new Set(edges).size).toBe(4);
    });
  });

  it("leaves the storva title in neutral text, not an area accent (ui-palette-refresh criterion 5)", () => {
    render(<HomePage />);

    const title = screen.getByRole("heading", { level: 1 });

    expect(title.textContent).toBe("storva");
    // No colour of its own: it inherits the body colour, colors.text.
    expect(title.style.color).toBe("");
  });

  it("renders the app name as the single top-level heading", () => {
    render(<HomePage />);

    const headings = screen.getAllByRole("heading", { level: 1 });

    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe("storva");
  });

  it("links to Settings", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("link", { name: "Settings" }).getAttribute("href"),
    ).toBe("/settings");
  });

  it("links to Exercises (exercise-management criterion 1)", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("link", { name: "Exercises" }).getAttribute("href"),
    ).toBe("/exercises");
  });

  it("links to Workouts (workout-management criterion 1)", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("link", { name: "Workouts" }).getAttribute("href"),
    ).toBe("/workouts");
  });

  // Order changed by the workout-history Feature Brief criterion 1.
  it("lists Workouts, then Exercises, then History, then Settings in the Main navigation (workout-management criterion 1)", () => {
    render(<HomePage />);

    const nav = screen.getByRole("navigation", { name: "Main" });

    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Workouts", "Exercises", "History", "Settings"]);
    expect(
      within(nav).getByRole("link", { name: "History" }).getAttribute("href"),
    ).toBe("/history");
  });

  describe("persistence banner (criterion 17)", () => {
    it.each(["denied", "missing", "throwing"] as const)(
      "shows the banner with a link to Settings when storage is not persisted (%s)",
      async (situation) => {
        const storagePersistence = await persistenceStateFor(situation);

        render(withAppShell(<HomePage />, { storagePersistence }));

        const banner = screen.getByRole("status");
        expect(banner.textContent).toContain(PERSISTENCE_WARNING_TEXT);
        expect(banner.querySelector("a[href='/settings']")?.textContent).toBe(
          "Open Settings",
        );
      },
    );

    it("has no dismiss control", async () => {
      const storagePersistence = await persistenceStateFor("denied");

      render(withAppShell(<HomePage />, { storagePersistence }));

      expect(screen.queryByRole("button")).toBeNull();
    });

    it("is not shown when storage is persisted", async () => {
      const storagePersistence = await persistenceStateFor("granted");

      render(withAppShell(<HomePage />, { storagePersistence }));

      expect(screen.queryByText(PERSISTENCE_WARNING_TEXT)).toBeNull();
    });

    it("disappears on a later launch where storage is granted", async () => {
      const { rerender } = render(
        withAppShell(<HomePage />, {
          storagePersistence: await persistenceStateFor("denied"),
        }),
      );

      rerender(
        withAppShell(<HomePage />, {
          storagePersistence: await persistenceStateFor("granted"),
        }),
      );

      expect(screen.queryByText(PERSISTENCE_WARNING_TEXT)).toBeNull();
    });

    it("reappears on a later launch where persistence was lost", async () => {
      const { rerender } = render(
        withAppShell(<HomePage />, {
          storagePersistence: await persistenceStateFor("granted"),
        }),
      );

      rerender(
        withAppShell(<HomePage />, {
          storagePersistence: await persistenceStateFor("denied"),
        }),
      );

      expect(screen.getByText(PERSISTENCE_WARNING_TEXT)).toBeTruthy();
    });
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<HomePage />);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable accessibility violations with the persistence banner", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    const { container } = render(
      withAppShell(<HomePage />, { storagePersistence }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
