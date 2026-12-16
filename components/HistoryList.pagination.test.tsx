import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRequire } from "node:module";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteHistoryEntry } from "@/lib/db/deleteHistoryEntry";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { localTime } from "@/testing/sessionFixtures";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// history-pagination criteria 1-5 on the list page.
const databases = testDatabaseFactory("storva-history-pagination-test");
const INVALID = "The page in the address isn't valid, so page 1 is shown.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function seed(db: StorvaDatabase, days: number) {
  const sessions = Array.from(
    { length: days },
    (_, day) =>
      historyPushDay({ startedAt: localTime(2026, 0, 1 + day, 9, 0) }).session,
  );
  await db.workoutSessions.bulkAdd(sessions);
  return sessions;
}

// Load the context the way `next/link` does (CommonJS), so both share one object.
const { RouterContext } = createRequire(import.meta.url)(
  "next/dist/shared/lib/router-context.shared-runtime",
);

// A Link only calls `onNavigate` when an router context exists.
const appRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(async () => {}),
};

function inRouter(db: StorvaDatabase): ReactNode {
  return (
    <RouterContext value={appRouter as never}>
      {withAppShell(<HistoryList />, { db })}
    </RouterContext>
  );
}

function renderList(db: StorvaDatabase, query = "") {
  setSearchParams(query);
  return render(inRouter(db));
}

function itemCount(): number {
  return within(screen.getByRole("list")).getAllByRole("listitem").length;
}

function linkNames(): string[] {
  return within(screen.getByRole("list"))
    .getAllByRole("link")
    .map((link) => link.getAttribute("aria-label") ?? "");
}

describe("HistoryList: pages", () => {
  it("shows 20 of 45 on page 1 with the pager (criterion 1)", async () => {
    const db = databases.open();
    await seed(db, 45);
    renderList(db);

    await screen.findByRole("list");
    expect(itemCount()).toBe(20);
    expect(linkNames()[0]).toContain("14 Feb 2026, 09:00");
    expect(linkNames()[19]).toContain("26 Jan 2026, 09:00");
    const nav = screen.getByRole("navigation", { name: "History pages" });
    expect(within(nav).getByText("Page 1 of 3")).toBeTruthy();
    expect(
      within(nav)
        .getByRole("link", { name: "Older workouts" })
        .getAttribute("href"),
    ).toBe("/history?page=2");
    expect(
      within(nav).queryByRole("link", { name: "Newer workouts" }),
    ).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows page 2 and 3 with their links (criterion 1)", async () => {
    const db = databases.open();
    await seed(db, 45);
    const { unmount } = renderList(db, "page=2");

    await screen.findByRole("list");
    expect(itemCount()).toBe(20);
    expect(linkNames()[0]).toContain("25 Jan 2026, 09:00");
    expect(linkNames()[19]).toContain("6 Jan 2026, 09:00");
    const nav = screen.getByRole("navigation", { name: "History pages" });
    expect(within(nav).getByText("Page 2 of 3")).toBeTruthy();
    expect(
      within(nav)
        .getByRole("link", { name: "Newer workouts" })
        .getAttribute("href"),
    ).toBe("/history");
    expect(
      within(nav)
        .getByRole("link", { name: "Older workouts" })
        .getAttribute("href"),
    ).toBe("/history?page=3");
    unmount();

    renderList(db, "page=3");
    await screen.findByRole("list");
    expect(itemCount()).toBe(5);
    const last = screen.getByRole("navigation", { name: "History pages" });
    expect(
      within(last)
        .getByRole("link", { name: "Newer workouts" })
        .getAttribute("href"),
    ).toBe("/history?page=2");
    expect(
      within(last).queryByRole("link", { name: "Older workouts" }),
    ).toBeNull();
  });

  it.each([0, 1, 20])(
    "shows no pager with %i sessions (criterion 2)",
    async (days) => {
      const db = databases.open();
      await seed(db, days);
      renderList(db);

      await (days === 0
        ? screen.findByText("No finished workouts yet.")
        : screen.findByRole("list"));
      if (days > 0) {
        expect(itemCount()).toBe(days);
      }
      expect(
        screen.queryByRole("navigation", { name: "History pages" }),
      ).toBeNull();
      expect(screen.queryByText(/^Page /)).toBeNull();
    },
  );

  it("puts the 21st on page 2 (criterion 2)", async () => {
    const db = databases.open();
    await seed(db, 21);
    renderList(db, "page=2");

    await screen.findByRole("list");
    expect(itemCount()).toBe(1);
    expect(screen.getByText("Page 2 of 2")).toBeTruthy();
  });

  it("puts an unreadable item on the last page (criterion 2)", async () => {
    const db = databases.open();
    await seed(db, 20);
    await db.table(db.workoutSessions.name).add({
      id: "broken",
      status: "finished",
      reps: 0,
    });
    renderList(db, "page=2");

    await screen.findByRole("list");
    expect(itemCount()).toBe(1);
    expect(screen.getByText("Unreadable workout")).toBeTruthy();
  });
});

describe("HistoryList: the page parameter", () => {
  it.each(["", "page=1", "page=3", "page=2&id=x"])(
    "shows no message for %j (criterion 3)",
    async (query) => {
      const db = databases.open();
      await seed(db, 45);
      renderList(db, query);

      await screen.findByRole("list");
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.getByText(/^Page \d of 3$/)).toBeTruthy();
    },
  );

  it.each([
    "page=",
    "page=abc",
    "page=0",
    "page=-1",
    "page=2.5",
    "page=02",
    "page=%2B2",
    "page=2&page=3",
  ])("shows page 1 and a message for %j (criterion 3)", async (query) => {
    const db = databases.open();
    await seed(db, 45);
    renderList(db, query);

    await screen.findByRole("list");
    expect(screen.getByRole("status").textContent).toBe(INVALID);
    expect(screen.getByText("Page 1 of 3")).toBeTruthy();
  });

  it.each(["page=4", "page=99999999999999999999"])(
    "shows the last page and a message for %j (criterion 3)",
    async (query) => {
      const db = databases.open();
      await seed(db, 45);
      renderList(db, query);

      await screen.findByRole("list");
      expect(screen.getByRole("status").textContent).toBe(
        "That page doesn't exist, so page 3, the last one, is shown.",
      );
      expect(screen.getByText("Page 3 of 3")).toBeTruthy();
    },
  );

  it("shows the empty text and the too-high message with no sessions (criterion 3)", async () => {
    const db = databases.open();
    renderList(db, "page=2");

    expect(await screen.findByText("No finished workouts yet.")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe(
      "That page doesn't exist, so page 1, the last one, is shown.",
    );
  });

  it("shows no page message while loading (criterion 3)", () => {
    const db = databases.open();
    renderList(db, "page=2");

    expect(screen.getByRole("status").textContent).toBe("Loading...");
  });
});

describe("HistoryList: live updates and focus", () => {
  it("moves to page 1 when page 2 vanishes (criterion 4)", async () => {
    const db = databases.open();
    const sessions = await seed(db, 21);
    renderList(db, "page=2");
    await screen.findByRole("list");

    const other = databases.open();
    await act(() => deleteHistoryEntry(other, sessions[0].id));

    await waitFor(() => expect(itemCount()).toBe(20));
    expect(screen.getByRole("status").textContent).toBe(
      "That page doesn't exist, so page 1, the last one, is shown.",
    );
    expect(
      screen.queryByRole("navigation", { name: "History pages" }),
    ).toBeNull();
  });

  it("shows the pager when a 21st session appears (criterion 4)", async () => {
    const db = databases.open();
    await seed(db, 20);
    renderList(db);
    await screen.findByRole("list");

    const newest = historyPushDay({ startedAt: localTime(2026, 5, 1, 9, 0) });
    await act(() => databases.open().workoutSessions.add(newest.session));

    expect(await screen.findByText("Page 1 of 2")).toBeTruthy();
    expect(linkNames()[0]).toContain("1 Jun 2026, 09:00");
  });

  it("focuses the first entry after a pager link, not on a direct load (criterion 5)", async () => {
    const db = databases.open();
    await seed(db, 45);
    const { rerender } = renderList(db);
    await screen.findByRole("list");
    expect(document.body).toBe(document.activeElement);

    await userEvent.click(screen.getByRole("link", { name: "Older workouts" }));
    setSearchParams("page=2");
    rerender(inRouter(db));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(screen.getByRole("list")).getAllByRole("link")[0],
      ),
    );
    expect(document.activeElement?.getAttribute("aria-label")).toContain(
      "25 Jan 2026, 09:00",
    );

    await userEvent.click(screen.getByRole("link", { name: "Newer workouts" }));
    setSearchParams("");
    rerender(inRouter(db));
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("aria-label")).toContain(
        "14 Feb 2026, 09:00",
      ),
    );
  });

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
    "moves no focus when a %s click leaves the page and the page later changes (criterion 5, scope 5)",
    async (_name, init) => {
      const db = databases.open();
      await seed(db, 45);
      const { rerender } = renderList(db);
      await screen.findByRole("list");

      fireEvent.click(screen.getByRole("link", { name: "Older workouts" }), init);
      setSearchParams("page=2");
      rerender(inRouter(db));

      await screen.findByText("Page 2 of 3");
      const entries = within(screen.getByRole("list")).getAllByRole("link");
      expect(document.activeElement).not.toBe(entries[0]);
    },
  );

  it("moves no focus on a directly loaded page 2 (criterion 5)", async () => {
    const db = databases.open();
    await seed(db, 45);
    renderList(db, "page=2");

    await screen.findByRole("list");
    expect(document.activeElement).toBe(document.body);
  });
});
