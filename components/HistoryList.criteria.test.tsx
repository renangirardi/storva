import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteHistoryEntry } from "@/lib/db/deleteHistoryEntry";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { addRawSessions, localTime } from "@/testing/sessionFixtures";
import HistoryList from "./HistoryList";

// Workout-history criteria whose list-page side Artificer's suite left to
// /lib only (Sentinel). Kept apart from HistoryList.test.tsx for max-lines.
const databases = testDatabaseFactory("storva-history-list-criteria-test");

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

function linkNames(): string[] {
  return within(screen.getByRole("list"))
    .getAllByRole("link")
    .map((link) => link.getAttribute("aria-label") ?? "");
}

describe("HistoryList: criteria on the list page", () => {
  it("shows 1 exercise · 1 set done for one exercise with one done set (criterion 7)", async () => {
    const db = databases.open();
    const { session } = historyPushDay({ finishedBy: null });
    await db.workoutSessions.add({
      ...session,
      exerciseIds: [session.exercises[1].exerciseId],
      exercises: [session.exercises[1]],
    });
    renderList(db);

    expect(await screen.findByText("1 exercise · 1 set done")).toBeTruthy();
  });

  it("lists page 1 of 200 finished sessions: 20 items and Page 1 of 10 (criterion 8, changed by history-pagination criterion 1)", async () => {
    const db = databases.open();
    await db.workoutSessions.bulkAdd(
      Array.from(
        { length: 200 },
        (_, day) =>
          historyPushDay({ startedAt: localTime(2026, 0, 1 + day, 9, 0) })
            .session,
      ),
    );
    renderList(db);

    const list = await screen.findByRole("list");
    // history-pagination criterion 1 (authorised test change): 200 -> 20.
    expect(within(list).getAllByRole("listitem")).toHaveLength(20);
    expect(screen.getByText("Page 1 of 10")).toBeTruthy();
  });

  it("shows · took 52:30 for a Finish from 18:05:00 to 18:57:30 (criterion 26)", async () => {
    const db = databases.open();
    const startedAt = localTime(2026, 10, 30, 18, 5);
    const { session } = historyPushDay({
      startedAt,
      finishedAt: new Date(startedAt.getTime() + (52 * 60 + 30) * 1000),
    });
    await db.workoutSessions.add(session);
    renderList(db);

    expect(
      await screen.findByText("2 exercises · 3 sets done · took 52:30"),
    ).toBeTruthy();
  });

  it("no longer lists an unreadable entry once it is deleted (criterion 36)", async () => {
    const db = databases.open();
    await db.workoutSessions.add(historyPushDay().session);
    await addRawSessions(db, { id: "broken", status: "finished" });
    renderList(db);
    await waitFor(() =>
      expect(screen.getAllByText("Unreadable workout")).toHaveLength(1),
    );

    await deleteHistoryEntry(db, "broken");

    await waitFor(() =>
      expect(screen.queryByText("Unreadable workout")).toBeNull(),
    );
    expect(linkNames()).toEqual(["Push day, 30 Nov 2026, 18:05"]);
  });

  it("shows a finished record with an offset timestamp as Unreadable workout, not a duration (scope items 1 and 6)", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await addRawSessions(db, {
      ...session,
      finishedAt: "2026-11-30T18:57:30+00:00",
    });
    renderList(db);

    const link = await screen.findByRole("link", {
      name: "Unreadable workout, Push day, 30 Nov 2026, 18:05",
    });
    expect(link.getAttribute("href")).toBe(
      `/history/entry?id=${encodeURIComponent(session.id)}`,
    );
    expect(screen.queryByText(/took/)).toBeNull();
  });
});
