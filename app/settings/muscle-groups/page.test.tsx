import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { colors } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";
import MuscleGroupsPage, { metadata } from "./page";

const databases = testDatabaseFactory("storva-muscle-groups-page-test");

afterEach(() => databases.dispose());

describe("MuscleGroupsPage", () => {
  it("has the title, one accent h1 and the screen nav", () => {
    render(withAppShell(<MuscleGroupsPage />));

    expect(metadata.title).toBe("Muscle groups | storva");
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Muscle groups",
    ]);
    expect(headings[0].style.color).toBe(toRgb(colors.accentSettings));
    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to settings", "/settings"],
    ]);
  });

  it("lists the seeded groups A-Z with Rename and Delete buttons", async () => {
    const db = databases.open();

    render(withAppShell(<MuscleGroupsPage />, { db }));

    await screen.findByLabelText("New muscle group");
    const names = Array.from(
      document.querySelectorAll("main > ul > li"),
      (item) => item.querySelector("span")?.textContent,
    );
    expect(names).toEqual([
      "Abdômen (Core)",
      "Antebraço",
      "Bíceps",
      "Costas",
      "Glúteos",
      "Ombros",
      "Panturrilha",
      "Peito",
      "Posterior de Coxa",
      "Quadríceps",
      "Tríceps",
    ]);
    for (const name of names) {
      expect(
        screen.getByRole("button", { name: `Rename ${name}` }),
      ).toBeTruthy();
      expect(
        screen.getByRole("button", { name: `Delete ${name}` }),
      ).toBeTruthy();
    }
  });

  it("has no detectable accessibility violations", async () => {
    const db = databases.open();

    const { container } = render(withAppShell(<MuscleGroupsPage />, { db }));
    await screen.findByLabelText("New muscle group");

    expect(await axe(container)).toHaveNoViolations();
  });
});
