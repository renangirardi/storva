import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { classifyHistoryRecord } from "@/lib/domain/historyEntry";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { addRawSessions } from "@/testing/sessionFixtures";
import {
  legDay,
  legDayZeroReps,
  pushDay,
  ROW_DELETE,
  sessionKeys,
  snapshotStores,
  UNKNOWN_STATUS_TEXT,
} from "@/testing/unreadableHistoryFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import HistoryEntryRows from "./HistoryEntryRows";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 4: Delete in the row.
const databases = testDatabaseFactory("storva-history-row-delete");
const DETAILED =
  "Delete the unreadable workout (Leg day, 1 Dec 2026, 18:00) from your history? Its sets will be lost and can't be recovered. Exercise defaults stay as they are.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderWith(...records: Record<string, unknown>[]) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  const user = userEvent.setup();
  const view = render(withAppShell(<HistoryList />, { db }));
  await screen.findByRole("list");
  return { db, user, ...view };
}

const button = (name: string) => screen.getByRole("button", { name });
const dialog = () => screen.getByRole("dialog");
const inDialog = (name: string) =>
  within(dialog()).getByRole("button", { name });

/** Two damaged rows: `Leg day` under 42, then one with no details under 43. */
const two = () => [legDayZeroReps({ id: 42 }), { id: 43, status: "finished" }];

describe("a row whose key no address can carry (criterion 4)", () => {
  it("has no link and one button, with no number when alone", async () => {
    await renderWith(legDayZeroReps({ id: 42 }), { ...pushDay() });

    const [first] = within(screen.getByRole("list")).getAllByRole("listitem");

    expect(within(first).queryByRole("link")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(button(ROW_DELETE).textContent).toBe("Delete from history");
  });

  it("numbers the two buttons of a page", async () => {
    await renderWith(...two());

    expect(
      screen.getAllByRole("button").map((b) => b.getAttribute("aria-label")),
    ).toEqual([`${ROW_DELETE}, 1 of 2`, `${ROW_DELETE}, 2 of 2`]);
  });

  it("asks with the row's details and focuses Cancel", async () => {
    const { user } = await renderWith(...two());

    await user.click(button(`${ROW_DELETE}, 1 of 2`));

    expect(dialog().querySelector("p")?.textContent).toBe(DETAILED);
    expect(document.activeElement).toBe(inDialog("Cancel"));
  });

  it("drops the parentheses when there are no details", async () => {
    const { user } = await renderWith(...two());

    await user.click(button(`${ROW_DELETE}, 2 of 2`));

    expect(dialog().querySelector("p")?.textContent).toBe(
      "Delete the unreadable workout from your history? Its sets will be lost and can't be recovered. Exercise defaults stay as they are.",
    );
  });

  it.each([
    ["Cancel", () => fireEvent.click(inDialog("Cancel"))],
    [
      "Escape",
      () => fireEvent(dialog(), new Event("cancel", { cancelable: true })),
    ],
  ])(
    "deletes nothing on %s and returns focus to its button",
    async (_, act) => {
      const { db, user } = await renderWith(...two());
      const trigger = button(`${ROW_DELETE}, 2 of 2`);
      await user.click(trigger);

      act();

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(document.activeElement).toBe(trigger);
      expect(await db.workoutSessions.count()).toBe(2);
      expect(screen.queryByRole("status")).toBeNull();
    },
  );

  it("makes one delete from two quick taps", async () => {
    const { db, user } = await renderWith(...two());
    const deletes = spyOnStore("workout_sessions", "delete");
    await user.click(button(`${ROW_DELETE}, 1 of 2`));
    const confirm = inDialog("Delete");

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(async () => expect(await db.workoutSessions.count()).toBe(1));
    expect(deletes.calls).toBe(1);
  });

  it('deletes the row of the number 5 and leaves the text "5"', async () => {
    const { db, user } = await renderWith(
      legDayZeroReps({ id: 5 }),
      legDay({ id: "5", workoutName: "Text key", status: "paused" }),
    );

    await user.click(button(ROW_DELETE));
    await user.click(inDialog("Delete"));

    await waitFor(async () => expect(await sessionKeys(db)).toEqual(["5"]));
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "/history/entry?id=5",
    );
  });

  describe.each<[string, IDBValidKey]>([
    ["a date", new Date(2026, 0, 1)],
    ["an array", ["a", 1]],
    ["empty text", ""],
    ["half a surrogate pair", "\ud800"],
  ])("under %s", (_, key) => {
    it.each([
      ["a finished", () => legDayZeroReps({ id: key })],
      ["an unknown", () => legDay({ id: key, status: "paused" })],
    ])("renders and deletes %s status record", async (status, build) => {
      const { db, user } = await renderWith(build(), { ...pushDay() });
      expect(screen.queryAllByRole("link")).toHaveLength(1);
      expect(screen.queryByText(UNKNOWN_STATUS_TEXT) !== null).toBe(
        status === "an unknown",
      );

      await user.click(button(ROW_DELETE));
      await user.click(inDialog("Delete"));

      await waitFor(() => expect(screen.queryByText("Leg day")).toBeNull());
      expect(await sessionKeys(db)).toHaveLength(1);
      expect(screen.getByRole("link").textContent).toBe("Push day");
    });
  });

  it("leaves exercises, workouts, meta and every other session unchanged", async () => {
    const { db, user } = await renderWith(...two(), { ...pushDay() });
    await db.workouts.add(storedWorkout("Legs", []));
    await db.meta.put({ key: "note", value: 1 });
    const before = await snapshotStores(db);

    await user.click(button(`${ROW_DELETE}, 1 of 2`));
    await user.click(inDialog("Delete"));

    await waitFor(async () => expect(await db.workoutSessions.count()).toBe(2));
    expect(await snapshotStores(db)).toEqual({
      ...before,
      sessions: before.sessions.filter((s) => (s.id as unknown) !== 42),
    });
    expect(routerPush).not.toHaveBeenCalled();
  });
});

describe("rows under binary keys (criterion 4)", () => {
  // jsdom can't store a binary key, so the rows are given their entries. The
  // delete by such a key is in `lib/db/deleteHistoryEntry.binaryKey.test.ts`.
  it("renders a numbered button and no link for each", () => {
    const entries = [new Uint8Array([1]), new Uint8Array([2]).buffer].map(
      (key) => classifyHistoryRecord(key, legDay({ status: "paused" })),
    );
    const actions = {
      db: databases.open(),
      onGone: vi.fn(),
      onClosedByRemoval: vi.fn(),
    };

    render(<HistoryEntryRows ref={null} entries={entries} actions={actions} />);

    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen
        .getAllByRole("button", { name: /^Delete from history, workout/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual([`${ROW_DELETE}, 1 of 2`, `${ROW_DELETE}, 2 of 2`]);
  });
});
