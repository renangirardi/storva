import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { withRouter } from "@/testing/routerContext";
import { localTime } from "@/testing/sessionFixtures";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// history-pagination criterion 5 / scope 5: modified clicks leave focus alone.
const databases = testDatabaseFactory("storva-history-pagination-modifiers");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function seed(db: StorvaDatabase, days: number) {
  await db.workoutSessions.bulkAdd(
    Array.from(
      { length: days },
      (_, day) =>
        historyPushDay({ startedAt: localTime(2026, 0, 1 + day, 9, 0) })
          .session,
    ),
  );
}

function inRouter(db: StorvaDatabase): ReactNode {
  return withRouter(withAppShell(<HistoryList />, { db }));
}

function renderList(db: StorvaDatabase, query = "") {
  setSearchParams(query);
  return render(inRouter(db));
}

describe("HistoryList: modified clicks on the pager", () => {
  it("moves no focus when a modified click opens a new tab and the page later changes (criterion 5, scope 5)", async () => {
    const db = databases.open();
    await seed(db, 45);
    const { rerender } = renderList(db);
    await screen.findByRole("list");

    fireEvent.click(screen.getByRole("link", { name: "Older workouts" }), {
      ctrlKey: true,
    });
    setSearchParams("page=2");
    rerender(inRouter(db));

    await screen.findByText("Page 2 of 3");
    const entries = within(screen.getByRole("list")).getAllByRole("link");
    expect(document.activeElement).not.toBe(entries[0]);
  });

  it.each([
    ["shift", { shiftKey: true }],
    ["meta", { metaKey: true }],
    ["alt", { altKey: true }],
  ])(
    "moves no focus when a %s-modified click leaves the page and the page later changes (criterion 5, scope 5)",
    async (_name, init) => {
      const db = databases.open();
      await seed(db, 45);
      const { rerender } = renderList(db);
      await screen.findByRole("list");

      fireEvent.click(
        screen.getByRole("link", { name: "Older workouts" }),
        init,
      );
      setSearchParams("page=2");
      rerender(inRouter(db));

      await screen.findByText("Page 2 of 3");
      const entries = within(screen.getByRole("list")).getAllByRole("link");
      expect(document.activeElement).not.toBe(entries[0]);
    },
  );
});
