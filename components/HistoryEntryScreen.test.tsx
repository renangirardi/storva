import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import {
  addRawSessions,
  durationSet,
  loadSet,
  localTime,
  seedPushDaySession,
} from "@/testing/sessionFixtures";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import HistoryEntryScreen from "./HistoryEntryScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-history-entry-screen-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const NOT_FOUND = "This workout isn't in your history.";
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

async function renderEntry(records: Record<string, unknown>[], id?: string) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  if (id !== undefined) {
    setSearchParams(`id=${encodeURIComponent(id)}`);
  }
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

describe("HistoryEntryScreen: detail", () => {
  it("shows the snapshot with done sets only (criterion 10)", async () => {
    const { session } = historyPushDay({ finishedBy: null });
    const { container } = await renderSession(session);

    expect(screen.getByText("Started 30 Nov 2026, 18:05")).toBeTruthy();
    expect(
      within(exercise("Bench press")).getByText(
        "2 sets done · planned 3 · rest 90s",
      ),
    ).toBeTruthy();
    expect(setLines("Bench press")).toEqual([
      "Set 1: 12.5 kg x 8 reps",
      "Set 2: 15 kg x 1 rep",
    ]);
    expect(
      within(exercise("Running")).getByText(
        "1 set done · planned 1 · rest 60s",
      ),
    ).toBeTruthy();
    expect(setLines("Running")).toEqual(["Set 1: 30:00"]);
    expect(container.textContent).not.toContain("x 6");
    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent),
    ).toEqual(["Bench press", "Running"]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("formats an hour-long duration and a 0 kg set (criterion 11)", async () => {
    const { session } = historyPushDay();
    await renderSession({
      ...session,
      exercises: [
        { ...session.exercises[0], sets: [loadSet(0, 10)] },
        { ...session.exercises[1], sets: [durationSet(3900)] },
      ],
    });

    expect(setLines("Bench press")).toEqual(["Set 1: 0 kg x 10 reps"]);
    expect(setLines("Running")).toEqual(["Set 1: 1:05:00"]);
  });

  it("says No sets done. for an exercise with none done (criterion 12)", async () => {
    const { session } = historyPushDay();
    await renderSession({
      ...session,
      exercises: [
        session.exercises[0],
        { ...session.exercises[1], sets: [durationSet(60, false)] },
      ],
    });

    const running = exercise("Running");
    expect(
      within(running).getByText("0 sets done · planned 1 · rest 60s"),
    ).toBeTruthy();
    expect(within(running).getByText("No sets done.")).toBeTruthy();
  });

  it("keeps the record's exercise order (criterion 14)", async () => {
    const { session } = historyPushDay();
    await renderSession({
      ...session,
      exerciseIds: [...session.exerciseIds].reverse(),
      exercises: [...session.exercises].reverse(),
    });

    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent),
    ).toEqual(["Running", "Bench press"]);
  });

  it.each([
    ["no id", undefined],
    ["an unknown id", "00000000-0000-4000-8000-ffffffffffff"],
  ])("shows not found with %s (criterion 16)", async (_label, id) => {
    await renderEntry([], id);
    expect(await screen.findByText(NOT_FOUND)).toBeTruthy();
  });

  it("shows not found for an in-progress record (criterion 16)", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    setSearchParams(`id=${session.id}`);
    render(withAppShell(<HistoryEntryScreen />, { db }));
    expect(await screen.findByText(NOT_FOUND)).toBeTruthy();
  });

  it("switches to not found when another window removes it (criterion 17)", async () => {
    const { session } = historyPushDay();
    await renderSession(session);

    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
    await otherWindow.workoutSessions.clear();

    expect(await screen.findByText(NOT_FOUND)).toBeTruthy();
  });

  it("shows the failed-read alert (criterion 18)", async () => {
    const db = databases.open();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.workoutSessions, "get").mockRejectedValue(new Error("x"));
    setSearchParams("id=any");
    render(withAppShell(<HistoryEntryScreen />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your history. Reload storva to try again.",
    );
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("shows an unreadable entry's safe details and Delete, no sets (criterion 22)", async () => {
    const startedAt = localTime(2026, 10, 30, 18, 5).toISOString();
    await renderEntry(
      [
        {
          id: "broken",
          status: "finished",
          workoutName: "Leg day",
          startedAt,
          exercises: 1,
        },
      ],
      "broken",
    );

    expect(await screen.findByText("Unreadable workout")).toBeTruthy();
    expect(screen.getByText("Leg day")).toBeTruthy();
    expect(screen.getByText("30 Nov 2026, 18:05")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Delete from history" }),
    ).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toEqual([]);
  });
});

describe("HistoryEntryScreen: duration", () => {
  it("shows no duration line without finishedBy (criterion 25)", async () => {
    const { session } = historyPushDay({ finishedBy: null });
    const { container } = await renderSession(session);
    expect(container.textContent).not.toMatch(/Took|automatically/);
  });

  it("shows Took for a Finish (criterion 26)", async () => {
    const { session } = historyPushDay({
      finishedAt: new Date(localTime(2026, 10, 30, 18, 57).getTime() + 30_000),
    });
    await renderSession(session);
    expect(screen.getByText("Took 52:30")).toBeTruthy();
  });

  it("explains an expiry (criterion 28)", async () => {
    const { session } = historyPushDay({ finishedBy: "expiry" });
    await renderSession(session);
    expect(
      screen.getByText("Finished automatically, so no duration."),
    ).toBeTruthy();
  });

  it.each([
    [-1, undefined],
    [86_401, undefined],
    [86_400, "Took 24:00:00"],
    [0, "Took 0:00"],
  ])("with %i s shows %s (criterion 29)", async (seconds, line) => {
    const startedAt = localTime(2026, 10, 30, 18, 5);
    const { session } = historyPushDay({
      startedAt,
      finishedAt: new Date(startedAt.getTime() + seconds * 1000),
    });
    const { container } = await renderSession(session);
    if (line) {
      expect(screen.getByText(line)).toBeTruthy();
    } else {
      expect(container.textContent).not.toContain("Took");
    }
  });
});

describe("HistoryEntryScreen: delete", () => {
  const deleteButton = () =>
    screen.getByRole("button", { name: "Delete from history" });

  it("opens the dialog; Cancel changes nothing and returns focus (criterion 30)", async () => {
    const { session } = historyPushDay();
    const { db, user } = await renderSession(session);

    await user.click(deleteButton());
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(
      "Delete this workout from your history? Its sets will be lost and can't be recovered. Exercise defaults stay as they are.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(deleteButton());
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
  });

  it("deletes that record only and goes to /history (criterion 31)", async () => {
    const { session } = historyPushDay();
    const other = historyPushDay().session;
    const { db, user } = await renderEntry([session, other], session.id);
    await screen.findByText("Push day");
    const { session: running } = await seedPushDaySession(db);

    await user.click(deleteButton());
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledExactlyOnceWith("/history"),
    );
    expect(await db.workoutSessions.get(session.id)).toBeUndefined();
    expect(await db.workoutSessions.get(other.id)).toEqual(other);
    expect(await db.workoutSessions.get(running.id)).toEqual(running);
    expect(screen.queryByText(NOT_FOUND)).toBeNull();
  });

  it("keeps the detail and shows an alert when the delete fails (criterion 33)", async () => {
    const { session } = historyPushDay();
    const { db, user } = await renderSession(session);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.workoutSessions, "delete").mockRejectedValue(new Error("x"));

    await user.click(deleteButton());
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the workout. Try again.",
    );
    expect(screen.getByText("Push day")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(deleteButton()));
    vi.mocked(db.workoutSessions.delete).mockRestore();
    expect(await db.workoutSessions.get(session.id)).toEqual(session);

    await user.click(deleteButton());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows not found when another window deleted it meanwhile (criterion 34)", async () => {
    const { session } = historyPushDay();
    const { db, user } = await renderSession(session);
    await user.click(deleteButton());
    await screen.findByRole("dialog");
    // Simulate the other window's delete landing before the confirm's read.
    vi.spyOn(db.workoutSessions, "get").mockResolvedValue(undefined);

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(NOT_FOUND)).toBeTruthy();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("attempts one delete for two quick taps (criterion 35)", async () => {
    const { session } = historyPushDay();
    const { db, user } = await renderSession(session);
    const remove = vi.spyOn(db.workoutSessions, "delete");
    await user.click(deleteButton());
    const confirm = await screen.findByRole("button", { name: "Delete" });

    await Promise.all([user.click(confirm), user.click(confirm)]);

    await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(1));
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("deletes an unreadable entry with a string key (criterion 36)", async () => {
    const { db, user } = await renderEntry(
      [{ id: "broken", status: "finished" }],
      "broken",
    );
    await screen.findByText("Unreadable workout");

    await user.click(deleteButton());
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/history"));
    expect(await db.workoutSessions.count()).toBe(0);
  });
});
