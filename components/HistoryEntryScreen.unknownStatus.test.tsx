import { render, screen, waitFor, within } from "@testing-library/react";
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
  DELETED_TEXT,
  legDay,
  NOT_FOUND_TEXT,
  pushDay,
  sessionKeys,
  UNKNOWN_STATUS_TEXT,
  writeSessionUnseen,
} from "@/testing/unreadableHistoryFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 2: detail and its delete.
const DATABASE_NAME = "storva-detail-unknown-status";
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

const paused = () => legDay({ id: "leg-day", status: "paused" });

async function seed() {
  const db = databases.open();
  await addRawSessions(db, paused(), { ...pushDay() });
  return db;
}

async function openDeleteDialog() {
  const db = await seed();
  setSearchParams("id=leg-day");
  const user = userEvent.setup();
  render(withAppShell(<HistoryEntryScreen />, { db }));
  await user.click(
    await screen.findByRole("button", { name: "Delete from history" }),
  );
  const confirm = within(screen.getByRole("dialog")).getByRole("button", {
    name: "Delete",
  });
  return { db, user, confirm };
}

describe("an unknown status on the detail (criterion 2)", () => {
  it("is linked from its row, which has no Delete button", async () => {
    const db = await seed();
    render(withAppShell(<HistoryList />, { db }));

    const link = await screen.findByRole("link", {
      name: "Unreadable workout, Leg day, 1 Dec 2026, 18:00",
    });

    expect(link.getAttribute("href")).toBe("/history/entry?id=leg-day");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the safe texts, Delete from history and no sets", async () => {
    const db = await seed();
    setSearchParams("id=leg-day");
    const { container } = render(withAppShell(<HistoryEntryScreen />, { db }));

    await screen.findByText(UNKNOWN_STATUS_TEXT);

    expect(screen.getByText("Unreadable workout")).toBeTruthy();
    expect(screen.getByText("Leg day")).toBeTruthy();
    expect(screen.getByText("1 Dec 2026, 18:00")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Delete from history" }),
    ).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toEqual([]);
    expect(container.textContent).not.toContain("kg");
  });

  it("deletes that record only, goes to /history and focuses the line", async () => {
    const { db, user, confirm } = await openDeleteDialog();

    await user.click(confirm);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/history"));
    expect(await sessionKeys(db)).toHaveLength(1);
    expect(await db.workoutSessions.get("leg-day")).toBeUndefined();

    render(withAppShell(<HistoryList />, { db }));
    const line = await screen.findByText(DELETED_TEXT);
    expect(document.activeElement).toBe(line);
  });

  it.each([
    [
      "seen by this window",
      async (db: StorvaDatabase) => {
        otherWindow = new StorvaDatabase({ name: db.name });
        await otherWindow
          .table("workout_sessions")
          .put(legDay({ id: "leg-day", status: "in-progress" }));
      },
    ],
    [
      "not seen yet",
      (db: StorvaDatabase) =>
        writeSessionUnseen(
          db,
          legDay({ id: "leg-day", status: "in-progress" }),
        ),
    ],
  ])(
    "deletes nothing once it is in progress, %s",
    async (_, makeInProgress) => {
      const { db, user, confirm } = await openDeleteDialog();

      await makeInProgress(db);
      // Seen: the screen has already dropped the dialog with its button.
      if (confirm.isConnected) {
        await user.click(confirm);
      }

      expect(await screen.findByText(NOT_FOUND_TEXT)).toBeTruthy();
      expect(await db.workoutSessions.count()).toBe(2);
      expect(routerPush).not.toHaveBeenCalled();
    },
  );
});
