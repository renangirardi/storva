import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { fixtureId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { addRawSessions, loadSet, localTime } from "@/testing/sessionFixtures";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import HistoryEntryScreen from "./HistoryEntryScreen";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-history-entry-criteria-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderEntry(records: Record<string, unknown>[], id: string) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  setSearchParams(`id=${encodeURIComponent(id)}`);
  const user = userEvent.setup();
  const view = render(withAppShell(<HistoryEntryScreen />, { db }));
  return { db, user, ...view };
}

async function renderSession(session: FinishedSession) {
  const rendered = await renderEntry([session], session.id);
  await screen.findByText(session.workoutName);
  return rendered;
}

function exercise(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

function setLines(name: string): string[] {
  return within(exercise(name))
    .queryAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

// Criteria Artificer's suite covered only in /lib or only on the list page
// (Sentinel): each gets one detail-page test named after it.
describe("HistoryEntryScreen: criteria on the detail page", () => {
  it("lists four done sets against planned 3 as 4 sets done · planned 3, all four shown (criterion 13)", async () => {
    const { session } = historyPushDay();
    await renderSession({
      ...session,
      exercises: [
        {
          ...session.exercises[0],
          sets: [
            loadSet(10, 8),
            loadSet(10, 7),
            loadSet(10, 6),
            loadSet(10, 5),
          ],
        },
        session.exercises[1],
      ],
    });

    expect(
      within(exercise("Bench press")).getByText(
        "4 sets done · planned 3 · rest 90s",
      ),
    ).toBeTruthy();
    expect(setLines("Bench press")).toHaveLength(4);
  });

  it("still shows Push day and Bench press after the exercise is renamed and the workout deleted (criterion 15)", async () => {
    const { bench, session } = historyPushDay();
    const db = databases.open();
    await db.exercises.add({ ...bench, name: "Flat bench" });
    await renderSession(session);

    expect(screen.getByText("Push day")).toBeTruthy();
    expect(exercise("Bench press")).toBeTruthy();
    expect(screen.queryByText("Flat bench")).toBeNull();
  });

  it("shows Took 3:05:00 for a Finish 3 h 5 min after the start (criterion 26)", async () => {
    const startedAt = localTime(2026, 10, 30, 18, 5);
    const { session } = historyPushDay({
      startedAt,
      finishedAt: new Date(startedAt.getTime() + (3 * 3600 + 5 * 60) * 1000),
    });
    await renderSession(session);
    expect(screen.getByText("Took 3:05:00")).toBeTruthy();
  });

  describe("in Europe/London (criterion 27)", () => {
    // Same approach as lib/domain/isSessionExpired.test.ts (Node re-reads
    // TZ when it changes), but restored to the zone resolved before: on
    // Windows, deleting TZ leaves Node on the last zone set.
    const originalTz =
      process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    beforeEach(() => {
      process.env.TZ = "Europe/London";
    });
    afterEach(() => {
      process.env.TZ = originalTz;
    });

    it("shows Took 55:00 from 00:30Z to 01:25Z on 25 Oct 2026, across the BST to GMT change (criterion 27)", async () => {
      const { session } = historyPushDay();
      await renderSession({
        ...session,
        startedAt: "2026-10-25T00:30:00.000Z",
        finishedAt: "2026-10-25T01:25:00.000Z",
        finishedBy: "finish",
      });

      // The zone took effect: the start reads 01:30 BST, as in the Brief.
      expect(screen.getByText("Started 25 Oct 2026, 01:30")).toBeTruthy();
      expect(screen.getByText("Took 55:00")).toBeTruthy();
    });

    it("shows Took 55:00 from 23:40Z on 1 Dec to 00:35Z on 2 Dec 2026, across midnight (criterion 27)", async () => {
      const { session } = historyPushDay();
      await renderSession({
        ...session,
        startedAt: "2026-12-01T23:40:00.000Z",
        finishedAt: "2026-12-02T00:35:00.000Z",
        finishedBy: "finish",
      });

      expect(screen.getByText("Started 1 Dec 2026, 23:40")).toBeTruthy();
      expect(screen.getByText("Took 55:00")).toBeTruthy();
    });
  });

  it("then lands on /history without the entry, showing Deleted from history. focused (criterion 31)", async () => {
    const { session } = historyPushDay();
    const other = historyPushDay({
      startedAt: localTime(2026, 11, 1, 9, 0),
    }).session;
    const { db, user, unmount } = await renderEntry(
      [session, other],
      session.id,
    );
    await screen.findByText("Started 30 Nov 2026, 18:05");

    await user.click(
      screen.getByRole("button", { name: "Delete from history" }),
    );
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/history"));
    unmount();
    render(withAppShell(<HistoryList />, { db }));

    const status = await screen.findByRole("status");
    expect(status.textContent).toBe("Deleted from history.");
    await waitFor(() => expect(document.activeElement).toBe(status));
    await waitFor(() =>
      expect(
        screen.getAllByRole("link").map((link) => link.getAttribute("href")),
      ).toEqual([`/history/entry?id=${encodeURIComponent(other.id)}`]),
    );
  });

  it("shows all 600 set lines of 30 exercises with 20 done sets each (edge case: largest session)", async () => {
    const { session } = historyPushDay();
    const template = session.exercises[0];
    const exercises = Array.from({ length: 30 }, (_, index) => ({
      ...template,
      exerciseId: fixtureId(),
      exerciseName: `Exercise ${index + 1}`,
      sets: Array.from({ length: 20 }, (_, rep) => loadSet(10, rep + 1)),
    }));
    await renderSession({
      ...session,
      exerciseIds: exercises.map((entry) => entry.exerciseId),
      exercises,
    });

    expect(screen.getAllByRole("region", { name: /^Exercise / })).toHaveLength(
      30,
    );
    expect(setLines("Exercise 30")).toHaveLength(20);
    expect(
      screen
        .getAllByRole("listitem")
        .filter((item) => item.textContent?.startsWith("Set ")),
    ).toHaveLength(600);
  });
});
