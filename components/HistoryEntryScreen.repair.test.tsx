import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { addRawSessions } from "@/testing/sessionFixtures";
import {
  legDay,
  legDayZeroReps,
  NOT_FOUND_TEXT,
  pushDay,
  writeSessionUnseen,
} from "@/testing/unreadableHistoryFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 3: a workout that became readable.
const DATABASE_NAME = "storva-detail-repair";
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

/** A readable `Leg day` under the fixture's UUID, and a damaged copy. */
function pair(damage: "unknown status" | "reps: 0") {
  const repaired = legDay({ id: pushDay().id });
  const damaged =
    damage === "reps: 0"
      ? legDayZeroReps({ id: repaired.id })
      : { ...repaired, status: "paused" };
  return { repaired, damaged, id: repaired.id as string };
}

const trigger = () =>
  screen.getByRole("button", { name: "Delete from history" });
const sets = () => screen.queryAllByRole("listitem");

async function openDialogFor(record: Record<string, unknown>) {
  const db = databases.open();
  await addRawSessions(db, record);
  setSearchParams(`id=${record.id as string}`);
  const user = userEvent.setup();
  render(withAppShell(<HistoryEntryScreen />, { db }));
  await user.click(
    await screen.findByRole("button", { name: "Delete from history" }),
  );
  const dialog = screen.getByRole("dialog");
  const confirm = within(dialog).getByRole("button", { name: "Delete" });
  return { db, user, dialog, confirm };
}

/** Another window's write, with its change notification. */
async function writeElsewhere(record: Record<string, unknown>) {
  otherWindow ??= new StorvaDatabase({ name: DATABASE_NAME });
  await otherWindow.table("workout_sessions").put(record);
}

async function expectKeptAndShown(db: StorvaDatabase) {
  await waitFor(() => expect(sets().length).toBeGreaterThan(0));
  // The dialog closes in an effect, after the render that shows the sets.
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger()));
  expect(await db.workoutSessions.count()).toBe(1);
  expect(routerPush).not.toHaveBeenCalled();
}

async function deleteAgain(
  db: StorvaDatabase,
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.click(trigger());
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }),
  );
  await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/history"));
  expect(await db.workoutSessions.count()).toBe(0);
}

describe.each(["unknown status", "reps: 0"] as const)(
  "repaired while the dialog is open, from %s (criterion 3)",
  (damage) => {
    it("keeps it when this window has not seen the repair, then deletes it when asked again", async () => {
      const { repaired, damaged } = pair(damage);
      const { db, user, confirm } = await openDialogFor(damaged);
      await writeSessionUnseen(db, repaired);

      await user.click(confirm);

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(trigger()));
      expect(await db.workoutSessions.count()).toBe(1);
      expect(routerPush).not.toHaveBeenCalled();

      // The other window's change notification arrives.
      await writeElsewhere(repaired);
      await expectKeptAndShown(db);
      await deleteAgain(db, user);
    });

    it("closes the dialog when the repair arrives first, then deletes it when asked again", async () => {
      const { repaired, damaged } = pair(damage);
      const { db, user } = await openDialogFor(damaged);

      await writeElsewhere(repaired);

      await expectKeptAndShown(db);
      await deleteAgain(db, user);
    });

    it("ignores a confirm click that lands just after the repair closed the dialog", async () => {
      const { repaired, damaged } = pair(damage);
      const { db, confirm } = await openDialogFor(damaged);
      await writeElsewhere(repaired);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

      fireEvent.click(confirm);

      // A delete would have disabled the dialog's buttons at once.
      expect((confirm as HTMLButtonElement).disabled).toBe(false);
      await expectKeptAndShown(db);
    });
  },
);

describe("other changes while the dialog is open (edge cases)", () => {
  it("still deletes a readable workout that was damaged meanwhile", async () => {
    const { repaired, damaged } = pair("reps: 0");
    const { db, user, confirm } = await openDialogFor(repaired);
    await writeElsewhere(damaged);
    await waitFor(() => expect(sets()).toEqual([]));

    await user.click(confirm);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/history"));
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("says it isn't in history once repaired to in-progress", async () => {
    const { repaired, damaged } = pair("unknown status");
    const { db } = await openDialogFor(damaged);

    await writeElsewhere({ ...repaired, status: "in-progress" });

    expect(await screen.findByText(NOT_FOUND_TEXT)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.workoutSessions.count()).toBe(1);
  });
});
