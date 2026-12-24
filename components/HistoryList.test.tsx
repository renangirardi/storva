import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { markHistoryEntryDeleted } from "@/hooks/useHistoryDeletedNotice";
import { historyPushDay } from "@/testing/historyFixtures";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";

import {
  addRawSessions,
  localTime,
  seedPushDaySession,
} from "@/testing/sessionFixtures";
import { deleteHistoryEntry } from "@/lib/db/deleteHistoryEntry";
import { finishWorkoutSession } from "@/lib/db/finishWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import HistoryList from "./HistoryList";

const DATABASE_NAME = "storva-history-list-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const EMPTY = "No finished workouts yet.";
const A_ID = "00000000-0000-4000-8000-a00000000000";
const B_ID = "00000000-0000-4000-8000-b00000000000";
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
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

describe("HistoryList", () => {
  it("says there is nothing yet with no records (criterion 2)", async () => {
    renderList(databases.open());
    expect(await screen.findByText(EMPTY)).toBeTruthy();
  });

  it("does not list an in-progress record (criterion 3)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    renderList(db);
    expect(await screen.findByText(EMPTY)).toBeTruthy();
  });

  it("orders entries newest first by startedAt (criterion 4)", async () => {
    const db = databases.open();
    const starts = [
      localTime(2026, 11, 1, 9, 0),
      localTime(2026, 11, 3, 18, 5),
      localTime(2026, 11, 2, 7, 30),
    ];
    await db.workoutSessions.bulkAdd(
      starts.map((startedAt) => historyPushDay({ startedAt }).session),
    );
    renderList(db);
    await screen.findByRole("list");

    expect(linkNames()).toEqual([
      "Push day, 3 Dec 2026, 18:05",
      "Push day, 2 Dec 2026, 07:30",
      "Push day, 1 Dec 2026, 09:00",
    ]);
  });

  it("orders entries with the same start by id ascending (criterion 5)", async () => {
    const db = databases.open();
    const { session } = historyPushDay();
    await db.workoutSessions.bulkAdd([
      { ...session, id: B_ID, workoutName: "B" },
      { ...session, id: A_ID, workoutName: "A" },
    ]);
    renderList(db);
    await screen.findByRole("list");

    expect(linkNames().map((name) => name.split(",")[0])).toEqual(["A", "B"]);
  });

  it("shows name, start, summary and an accessible link, with no took without finishedBy (criterion 6)", async () => {
    const db = databases.open();
    const { session } = historyPushDay({ finishedBy: null });
    await db.workoutSessions.add(session);
    const { container } = renderList(db);

    const link = await screen.findByRole("link", {
      name: "Push day, 30 Nov 2026, 18:05",
    });
    expect(link.textContent).toBe("Push day");
    expect(link.getAttribute("href")).toBe(
      `/history/entry?id=${encodeURIComponent(session.id)}`,
    );
    expect(screen.getByText("30 Nov 2026, 18:05")).toBeTruthy();
    expect(screen.getByText("2 exercises · 3 sets done")).toBeTruthy();
    expect(container.textContent).not.toContain("took");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("appends took for a Finish, but not for an expiry (criteria 26, 28)", async () => {
    const db = databases.open();
    const timed = historyPushDay({
      finishedAt: localTime(2026, 10, 30, 18, 57),
    }).session;
    const expired = historyPushDay({
      startedAt: localTime(2026, 10, 29, 18, 5),
      finishedBy: "expiry",
    }).session;
    await db.workoutSessions.bulkAdd([timed, expired]);
    renderList(db);

    expect(
      await screen.findByText("2 exercises · 3 sets done · took 52:00"),
    ).toBeTruthy();
    expect(screen.getByText("2 exercises · 3 sets done")).toBeTruthy();
  });

  it("adds a session finished in another window to the top of the list, live (criterion 9)", async () => {
    const db = databases.open();
    const first = historyPushDay().session;
    await db.workoutSessions.add(first);
    const { session: running } = await seedPushDaySession(
      db,
      localTime(2026, 11, 1, 9, 0),
    );
    renderList(db);
    await screen.findByRole("list");
    expect(linkNames()).toEqual(["Push day, 30 Nov 2026, 18:05"]);

    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
    await finishWorkoutSession(
      otherWindow,
      running.id,
      localTime(2026, 11, 1, 10, 0),
    );

    await waitFor(() =>
      expect(linkNames()).toEqual([
        "Push day, 1 Dec 2026, 09:00",
        "Push day, 30 Nov 2026, 18:05",
      ]),
    );
  });

  it("removes an entry deleted in another window, live (criterion 37)", async () => {
    const db = databases.open();
    const first = historyPushDay().session;
    const second = historyPushDay({
      startedAt: localTime(2026, 11, 1, 9, 0),
    }).session;
    await db.workoutSessions.bulkAdd([first, second]);
    renderList(db);
    await waitFor(() => expect(linkNames()).toHaveLength(2));

    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
    await deleteHistoryEntry(otherWindow, first.id);

    await waitFor(() =>
      expect(linkNames()).toEqual(["Push day, 1 Dec 2026, 09:00"]),
    );
  });

  it("shows the failed-read alert, never the unreadable text (criterion 18)", async () => {
    const db = databases.open();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.workoutSessions, "filter").mockImplementation(() => {
      throw new Error("read failed");
    });
    renderList(db);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your history. Reload storva to try again.",
    );
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("writes nothing to any table when opened (criterion 19)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    await db.workoutSessions.add(historyPushDay().session);
    const snapshot = async () =>
      Promise.all(db.tables.map((table) => table.toArray()));
    const before = await snapshot();
    renderList(db);
    await screen.findByRole("list");

    expect(await snapshot()).toEqual(before);
  });

  it("lists an unreadable entry in place with its safe details and link (criterion 20)", async () => {
    const db = databases.open();
    const newer = historyPushDay({
      startedAt: localTime(2026, 11, 2, 9, 0),
    }).session;
    const older = historyPushDay({
      startedAt: localTime(2026, 11, 1, 9, 0),
    }).session;
    await db.workoutSessions.bulkAdd([newer, older]);
    const { session: broken } = historyPushDay();
    const legDay = {
      ...broken,
      id: "leg-day",
      workoutName: "Leg day",
      startedAt: localTime(2026, 11, 1, 18, 0).toISOString(),
      exercises: [
        {
          ...broken.exercises[0],
          sets: [{ ...broken.exercises[0].sets[0], reps: 0 }],
        },
        broken.exercises[1],
      ],
    };
    await addRawSessions(db, legDay);
    const { container } = renderList(db);
    await screen.findByRole("list");

    expect(linkNames()).toEqual([
      "Push day, 2 Dec 2026, 09:00",
      "Unreadable workout, Leg day, 1 Dec 2026, 18:00",
      "Push day, 1 Dec 2026, 09:00",
    ]);
    const link = screen.getByRole("link", {
      name: "Unreadable workout, Leg day, 1 Dec 2026, 18:00",
    });
    expect(link.textContent).toBe("Unreadable workout");
    expect(link.getAttribute("href")).toBe("/history/entry?id=leg-day");
    expect(screen.getByText("Leg day")).toBeTruthy();
    expect(
      screen.getByText(
        "storva can't read this finished workout, so its sets can't be shown. Nothing has been deleted.",
      ),
    ).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts an undated unreadable entry last, unlinked with a non-string key (criterion 21)", async () => {
    const db = databases.open();
    await db.workoutSessions.add(historyPushDay().session);
    await addRawSessions(db, { id: 42, status: "finished" });
    renderList(db);
    const list = await screen.findByRole("list");

    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[1]).getByText("Unreadable workout")).toBeTruthy();
    expect(
      within(items[1]).getByText(
        "storva can't read this finished workout, so its sets can't be shown. Nothing has been deleted.",
      ),
    ).toBeTruthy();
    expect(
      within(items[1]).getByRole("button", {
        name: "Delete from history, workout that can't be read",
      }),
    ).toBeTruthy();
    expect(within(items[1]).queryByRole("link")).toBeNull();
  });

  it("shows and focuses Deleted from history. after a delete (criterion 31)", async () => {
    markHistoryEntryDeleted();
    renderList(databases.open());

    const status = await screen.findByRole("status", {
      name: "",
    });
    expect(status.textContent).toBe("Deleted from history.");
    await waitFor(() => expect(document.activeElement).toBe(status));
    expect(await screen.findByText(EMPTY)).toBeTruthy();
  });
});

describe("HistoryList snapshots (criterion 15)", () => {
  it("shows the stored names after the exercise is renamed and the workout deleted", async () => {
    const db = databases.open();
    const { bench, session } = historyPushDay();
    await db.exercises.add({ ...bench, name: "Flat bench" });
    await db.workoutSessions.add(session);
    renderList(db);

    expect(
      await screen.findByRole("link", { name: "Push day, 30 Nov 2026, 18:05" }),
    ).toBeTruthy();
    expect(await db.workouts.count()).toBe(0);
  });
});
