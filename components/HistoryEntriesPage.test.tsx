import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { withRouter } from "@/testing/routerContext";
import { addRawSessions, localTime } from "@/testing/sessionFixtures";
import {
  legDayZeroReps,
  ROW_DELETE,
} from "@/testing/unreadableHistoryFixtures";
import { flushEffects } from "@/testing/waits";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records edge cases of one `/history` page.
const DATABASE_NAME = "storva-history-entries-page";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

const sessionsFrom = (days: number, year: number) =>
  Array.from({ length: days }, (_, day) => ({
    ...historyPushDay({ startedAt: localTime(year, 0, day + 1) }).session,
  }));

const inRouter = (db: StorvaDatabase): ReactNode =>
  withRouter(withAppShell(<HistoryList />, { db }));

async function renderWith(...records: Record<string, unknown>[]) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  const view = render(inRouter(db));
  await screen.findByRole("list");
  // The list's first effects would otherwise use up a pager link's focus flag.
  flushEffects();
  return { db, user: userEvent.setup(), ...view };
}

describe("a row that moves page with its dialog open", () => {
  it("closes the dialog, deletes nothing, shows no line and focuses the first link", async () => {
    // 19 newer readable sessions leave `Leg day` last on page 1.
    const { db, user } = await renderWith(
      legDayZeroReps({ id: 42 }),
      ...sessionsFrom(19, 2027),
    );
    await user.click(screen.getByRole("button", { name: ROW_DELETE }));
    expect(screen.getByRole("dialog")).toBeTruthy();

    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
    const newer = historyPushDay({ startedAt: localTime(2027, 5, 1) });
    await act(() => otherWindow!.workoutSessions.add(newer.session));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getAllByRole("link")[0]),
    );
    expect(screen.getAllByRole("link")[0].getAttribute("aria-label")).toBe(
      "Push day, 1 Jun 2027, 00:00",
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();
    expect(await db.workoutSessions.count()).toBe(21);
  });
});

describe("arriving by a pager link", () => {
  it("focuses the first row button of a page with no link", async () => {
    const { db, rerender } = await renderWith(
      { id: 1, status: "finished" },
      { id: 2, status: "finished" },
      ...sessionsFrom(20, 2027),
    );
    await userEvent.click(screen.getByRole("link", { name: "Older workouts" }));
    setSearchParams("page=2");
    rerender(inRouter(db));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: `${ROW_DELETE}, 1 of 2` }),
      ),
    );
  });

  it("prefers the first link over an earlier row button", async () => {
    const { db, rerender } = await renderWith(
      legDayZeroReps({ id: 42 }),
      ...sessionsFrom(1, 2020),
      ...sessionsFrom(20, 2027),
    );
    await userEvent.click(screen.getByRole("link", { name: "Older workouts" }));
    setSearchParams("page=2");
    rerender(inRouter(db));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(screen.getByRole("list")).getByRole("link"),
      ),
    );
  });
});
