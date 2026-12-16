import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { localTime } from "@/testing/sessionFixtures";
import { sizing } from "@/styles/tokens";
import HistoryPage from "@/app/history/page";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// history-pagination criteria 3 (odd values), 5 (links) and 6 (quality),
// and the edge cases that the list tests don't reach. Sentinel.
const databases = testDatabaseFactory("storva-history-pagination-quality-test");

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

describe("HistoryList pager: quality (criterion 6)", () => {
  it.each(["", "page=2", "page=3"])(
    "passes the axe check with 45 sessions at %j",
    async (query) => {
      const db = databases.open();
      await seed(db, 45);
      setSearchParams(query);
      const { container } = render(withAppShell(<HistoryPage />, { db }));

      await screen.findByRole("navigation", { name: "History pages" });
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("styles each pager link as an icon nav link at least a touch target tall", async () => {
    const db = databases.open();
    await seed(db, 45);
    setSearchParams("page=2");
    render(withAppShell(<HistoryList />, { db }));

    const nav = await screen.findByRole("navigation", {
      name: "History pages",
    });
    for (const link of within(nav).getAllByRole("link")) {
      expect(link.style.display).toBe("inline-flex");
      expect(parseFloat(link.style.minHeight)).toBeGreaterThanOrEqual(
        sizing.touchTarget,
      );
    }
  });

  it("orders back icon, Newer, Page text, Older, forward icon, with decorative icons", async () => {
    const db = databases.open();
    await seed(db, 45);
    setSearchParams("page=2");
    render(withAppShell(<HistoryList />, { db }));

    const nav = await screen.findByRole("navigation", {
      name: "History pages",
    });
    const [newer, older] = within(nav).getAllByRole("link");
    expect(nav.textContent).toBe("Newer workoutsPage 2 of 3Older workouts");
    expect(
      newer.firstElementChild?.classList.contains("lucide-arrow-left"),
    ).toBe(true);
    expect(
      older.lastElementChild?.classList.contains("lucide-arrow-right"),
    ).toBe(true);
    for (const svg of nav.querySelectorAll("svg")) {
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
    expect(newer.textContent).toBe("Newer workouts");
    expect(older.textContent).toBe("Older workouts");
  });
});

describe("HistoryList: page values and states (criterion 3, edge cases)", () => {
  it.each(["1e3", "%202", "%EF%BC%92", "0x2"])(
    "shows page 1 and the invalid message for %j",
    async (value) => {
      const db = databases.open();
      await seed(db, 45);
      setSearchParams(`page=${value}`);
      render(withAppShell(<HistoryList />, { db }));

      await screen.findByRole("list");
      expect(screen.getByRole("status").textContent).toBe(
        "The page in the address isn't valid, so page 1 is shown.",
      );
      expect(screen.getByText("Page 1 of 3")).toBeTruthy();
    },
  );

  it("never echoes a very long value on screen", async () => {
    const db = databases.open();
    await seed(db, 45);
    const huge = "9".repeat(300);
    setSearchParams(`page=${huge}`);
    const { container } = render(withAppShell(<HistoryList />, { db }));

    await screen.findByRole("list");
    expect(container.textContent).not.toContain("9999999999");
    expect(screen.getByText("Page 3 of 3")).toBeTruthy();
  });

  it("does not focus the page message", async () => {
    const db = databases.open();
    await seed(db, 45);
    setSearchParams("page=9");
    render(withAppShell(<HistoryList />, { db }));

    expect(await screen.findByText(/^That page doesn.t exist/)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("page 3");
    expect(document.activeElement).toBe(document.body);
  });

  it("links Newer workouts from the page shown, not the address (edge case)", async () => {
    const db = databases.open();
    await seed(db, 45);
    setSearchParams("page=9");
    render(withAppShell(<HistoryList />, { db }));

    const link = await screen.findByRole("link", { name: "Newer workouts" });
    expect(link.getAttribute("href")).toBe("/history?page=2");
  });

  it("shows no pager and no page message after a failed read (criterion 3)", async () => {
    const db = databases.open();
    await seed(db, 45);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.workoutSessions, "filter").mockImplementation(() => {
      throw new Error("read failed");
    });
    setSearchParams("page=9");
    render(withAppShell(<HistoryList />, { db }));

    await screen.findByRole("alert");
    expect(screen.queryByRole("status")).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "History pages" }),
    ).toBeNull();
  });

  it("shows no pager while loading, even for a valid page (edge case)", () => {
    const db = databases.open();
    setSearchParams("page=3");
    render(withAppShell(<HistoryList />, { db }));

    expect(
      screen.queryByRole("navigation", { name: "History pages" }),
    ).toBeNull();
    expect(screen.queryByText(/^Page /)).toBeNull();
  });

  it("keeps ties on startedAt stable, so every entry shows once across pages", async () => {
    const db = databases.open();
    const sameInstant = localTime(2026, 0, 1, 9, 0);
    const sessions = Array.from(
      { length: 25 },
      () => historyPushDay({ startedAt: sameInstant }).session,
    );
    await db.workoutSessions.bulkAdd(sessions);
    const names: string[] = [];
    for (const query of ["", "page=2"]) {
      setSearchParams(query);
      const { unmount } = render(withAppShell(<HistoryList />, { db }));
      const list = await screen.findByRole("list");
      await waitFor(() =>
        expect(within(list).getAllByRole("listitem").length).toBeGreaterThan(0),
      );
      for (const link of within(list).getAllByRole("link")) {
        names.push(link.getAttribute("href") ?? "");
      }
      unmount();
    }
    expect(names).toHaveLength(25);
    expect(new Set(names).size).toBe(25);
  });
});
