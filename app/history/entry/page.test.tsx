import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import HistoryEntryPage, { metadata } from "./page";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-history-entry-page-test");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

describe("HistoryEntryPage (workout-history scope item 2)", () => {
  it("colours its Past workout title in the History accent (ui-palette-refresh criterion 5)", () => {
    render(withAppShell(<HistoryEntryPage />, { db: databases.open() }));

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Past workout");
    expect(title.style.color).toBe(toRgb(colors.accentHistory));
  });

  it("is titled Past workout", () => {
    render(withAppShell(<HistoryEntryPage />, { db: databases.open() }));

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent),
    ).toEqual(["Past workout"]);
    expect(metadata.title).toBe("Past workout | storva");
  });

  it.each([
    ["Home", "/"],
    ["Back to history", "/history"],
  ])("links to %s", (name, href) => {
    render(withAppShell(<HistoryEntryPage />, { db: databases.open() }));

    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
  });

  it("shows not found without an id (criterion 16)", async () => {
    const { container } = render(
      withAppShell(<HistoryEntryPage />, { db: databases.open() }),
    );

    expect(
      await screen.findByText("This workout isn't in your history."),
    ).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("HistoryEntryPage structure (workout-history criterion 40, automated part)", () => {
  it("goes h1 then one h2 per exercise, with each set list an ol", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);
    setSearchParams(`id=${session.id}`);
    const { container } = render(withAppShell(<HistoryEntryPage />, { db }));
    await screen.findByText("Push day");

    expect(
      screen
        .getAllByRole("heading")
        .map((heading) => `${heading.tagName} ${heading.textContent}`),
    ).toEqual(["H1 Past workout", "H2 Bench press", "H2 Running"]);
    for (const name of ["Bench press", "Running"]) {
      const lists = within(screen.getByRole("region", { name })).getAllByRole(
        "list",
      );
      expect(lists.map((list) => list.tagName)).toEqual(["OL"]);
    }
    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home and Back to history in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<HistoryEntryPage />, { db: databases.open() }));

    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to history", "/history"],
    ]);
  });
});
