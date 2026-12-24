import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { addRawSessions } from "@/testing/sessionFixtures";
import {
  legDay,
  legDayZeroReps,
  ROW_DELETE,
  UNKNOWN_STATUS_TEXT,
} from "@/testing/unreadableHistoryFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 6: quality of the new states.
const databases = testDatabaseFactory("storva-history-unreadable-quality");
const LONG_NAME = "L".repeat(50);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderList() {
  const db = databases.open();
  await addRawSessions(
    db,
    legDay({ id: 42, status: "paused", workoutName: LONG_NAME }),
    legDay({ id: "leg-day", status: "paused" }),
    legDayZeroReps({ id: 43 }),
  );
  const user = userEvent.setup();
  const view = render(withAppShell(<HistoryList />, { db }));
  await screen.findByRole("list");
  return { user, ...view };
}

const firstButton = () =>
  screen.getByRole("button", { name: `${ROW_DELETE}, 1 of 2` });

const confirmDelete = () =>
  within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" });

describe("accessibility of unreadable history rows (criterion 6)", () => {
  it("passes axe with linked and unlinked rows", async () => {
    const { container } = await renderList();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("passes axe with the dialog open", async () => {
    const { container, user } = await renderList();
    await user.click(firstButton());

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("passes axe with the failure message showing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container, user } = await renderList();
    spyOnStore("workout_sessions", "delete", () => true);
    await user.click(firstButton());
    await user.click(confirmDelete());

    await screen.findByRole("alert");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("passes axe with the line after a delete", async () => {
    const { container, user } = await renderList();
    await user.click(firstButton());
    await user.click(confirmDelete());

    await screen.findByRole("status");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("passes axe on the detail of an unknown status", async () => {
    const db = databases.open();
    await addRawSessions(db, legDay({ id: "leg-day", status: "paused" }));
    setSearchParams("id=leg-day");
    const { container } = render(withAppShell(<HistoryEntryScreen />, { db }));
    await screen.findByText(UNKNOWN_STATUS_TEXT);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("gives the row button the delete icon and touch-target height", async () => {
    await renderList();
    const button = firstButton();

    expect(parseInt(button.style.minHeight, 10)).toBeGreaterThanOrEqual(
      sizing.touchTarget,
    );
    expect(button.querySelector("svg.lucide-trash-2")).toBeTruthy();
  });

  it("lets a long name wrap", async () => {
    await renderList();

    expect(screen.getByText(LONG_NAME).style.overflowWrap).toBe("anywhere");
  });
});
