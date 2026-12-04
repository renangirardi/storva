import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import HistoryPage, { metadata } from "./page";

const databases = testDatabaseFactory("storva-history-page-test");

afterEach(() => databases.dispose());

describe("HistoryPage (workout-history scope item 2)", () => {
  it("is titled History, links Home, and says nothing yet (criterion 2)", async () => {
    const { container } = render(
      withAppShell(<HistoryPage />, { db: databases.open() }),
    );

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["History"]);
    expect(metadata.title).toBe("History | storva");
    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
    expect(await screen.findByText("No finished workouts yet.")).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("HistoryPage structure (workout-history criterion 40, automated part)", () => {
  it("puts each entry in a ul under the h1", async () => {
    const db = databases.open();
    await db.workoutSessions.bulkAdd([
      historyPushDay().session,
      historyPushDay().session,
    ]);
    const { container } = render(withAppShell(<HistoryPage />, { db }));

    const [first] = await screen.findAllByRole("link", { name: /^Push day, / });
    const entries = first.closest("ul");
    expect(entries).not.toBeNull();
    expect(
      within(entries as HTMLElement).getAllByRole("listitem"),
    ).toHaveLength(2);
    expect(
      screen.getAllByRole("heading").map((heading) => heading.tagName),
    ).toEqual(["H1"]);
    expect(await axe(container)).toHaveNoViolations();
  });
});
