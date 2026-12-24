import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { colors, sizing, spacing } from "@/styles/tokens";
import {
  expectLeadingActionIcon,
  expectNoIcon,
  expectRowIcon,
} from "@/testing/actionIcon";
import { withAppShell } from "@/testing/appShellContext";
import { toRgb } from "@/testing/colors";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { addRawSessions, localTime } from "@/testing/sessionFixtures";
import HistoryList from "./HistoryList";

// ui-icons-actions-lists criterion 4: the `/history` row icon. The rows are
// rendered through HistoryList, which reads and classifies the records.
const databases = testDatabaseFactory("storva-history-list-item-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function renderList(db: StorvaDatabase) {
  return render(withAppShell(<HistoryList />, { db }));
}

async function rowLinks(): Promise<HTMLElement[]> {
  return within(await screen.findByRole("list")).getAllByRole("link");
}

describe("HistoryListItem icon (ui-icons-actions-lists criterion 4)", () => {
  it("puts one history icon in accentHistory first inside each readable row's link", async () => {
    const db = databases.open();
    await db.workoutSessions.bulkAdd([
      historyPushDay({ startedAt: localTime(2026, 11, 2, 9, 0) }).session,
      historyPushDay({ startedAt: localTime(2026, 11, 1, 9, 0) }).session,
    ]);
    renderList(db);

    const links = await rowLinks();
    expect(links).toHaveLength(2);
    for (const link of links) {
      expectRowIcon(link, link, "lucide-history", colors.accentHistory);
    }
  });

  it("keeps the link's text, accessible name and href, and its date and summary lines", async () => {
    const db = databases.open();
    const { session } = historyPushDay({ finishedBy: null });
    await db.workoutSessions.add(session);
    renderList(db);

    const link = await screen.findByRole("link", {
      name: "Push day, 30 Nov 2026, 18:05",
    });
    expect(link.textContent).toBe("Push day");
    expect(link.getAttribute("href")).toBe(
      `/history/entry?id=${encodeURIComponent(session.id)}`,
    );
    const [item] = within(screen.getByRole("list")).getAllByRole("listitem");
    const lines = [...item.querySelectorAll("p")];
    expect(lines.map((line) => line.textContent)).toEqual([
      "Push day",
      "30 Nov 2026, 18:05",
      "2 exercises · 3 sets done",
    ]);
    for (const line of lines.slice(1)) {
      expectNoIcon(line);
      expect(line.style.color).toBe(toRgb(colors.textMuted));
    }
  });

  it("keeps the link's nav style and adds spacing.sm between icon and name", async () => {
    const db = databases.open();
    await db.workoutSessions.add(historyPushDay().session);
    renderList(db);

    const [link] = await rowLinks();
    expect(link.style.display).toBe("inline-flex");
    expect(link.style.alignItems).toBe("center");
    expect(link.style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(link.style.color).toBe(toRgb(colors.text));
    expect(link.style.gap).toBe(`${spacing.sm}px`);
  });

  it("gives an unreadable row no icon (Out of scope: error state)", async () => {
    const db = databases.open();
    await db.workoutSessions.add(historyPushDay().session);
    const { session: broken } = historyPushDay();
    await addRawSessions(db, {
      ...broken,
      id: "leg-day",
      startedAt: localTime(2026, 11, 1, 18, 0).toISOString(),
      exercises: [
        {
          ...broken.exercises[0],
          sets: [{ ...broken.exercises[0].sets[0], reps: 0 }],
        },
      ],
    });
    renderList(db);

    const items = within(await screen.findByRole("list")).getAllByRole(
      "listitem",
    );
    expect(items).toHaveLength(2);
    const unreadable = items.find((item) =>
      item.textContent?.startsWith("Unreadable workout"),
    );
    expect(unreadable).toBeDefined();
    expectNoIcon(unreadable!);
    expect(
      items.filter((item) => item.querySelector("svg.lucide-history")),
    ).toHaveLength(1);
  });

  it("gives an undated, unlinked unreadable row only its delete icon (edge case)", async () => {
    const db = databases.open();
    await addRawSessions(db, { id: 42, status: "finished" });
    renderList(db);

    const [item] = within(await screen.findByRole("list")).getAllByRole(
      "listitem",
    );
    expect(item.querySelector("svg.lucide-history")).toBeNull();
    expectLeadingActionIcon(
      within(item).getByRole("button", {
        name: "Delete from history, workout that can't be read",
      }),
      "lucide-trash-2",
    );
  });

  it("shows no icon when history is empty or fails to load (edge case)", async () => {
    const db = databases.open();
    const empty = renderList(db);
    await screen.findByText("No finished workouts yet.");
    expectNoIcon(empty.container);
    empty.unmount();

    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.workoutSessions, "filter").mockImplementation(() => {
      throw new Error("read failed");
    });
    const failed = renderList(db);
    await screen.findByRole("alert");
    expectNoIcon(failed.container);
  });
});
