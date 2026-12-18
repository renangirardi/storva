import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { colors } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { toRgb } from "@/testing/colors";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { expectScreenNavIcons } from "@/testing/screenNav";
import ProgressPage, { metadata } from "./page";

const databases = testDatabaseFactory("storva-progress-page-test");

afterEach(() => databases.dispose());

describe("ProgressPage (progress-dashboard criterion 3)", () => {
  it("is titled Progress, links Home only and colours its h1", async () => {
    render(withAppShell(<ProgressPage />, { db: databases.open() }));

    expect(metadata.title).toBe("Progress | storva");
    const titles = screen.getAllByRole("heading", { level: 1 });
    expect(titles.map((title) => title.textContent)).toEqual(["Progress"]);
    expect(titles[0].style.color).toBe(toRgb(colors.accentProgress));
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Home"]);
    expect(links[0].getAttribute("href")).toBe("/");
    expectScreenNavIcons([["Home", "/"]]);
    expect(await screen.findByText("No finished workouts yet.")).toBeTruthy();
  });
});
