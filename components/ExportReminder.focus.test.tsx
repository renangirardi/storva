import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveExportReminderDismissedAt } from "@/lib/db/saveExportReminderDismissedAt";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addFinished,
  findReminderBox,
  laterButton,
  PERSISTED,
  reminderBox,
} from "@/testing/exportReminderScreen";
import { holdStore, releaseHeldStores } from "@/testing/rawIndexedDb";
import ExportReminder from "./ExportReminder";

vi.mock("@/lib/db/saveExportReminderDismissedAt", { spy: true });

const DATABASE_NAME = "storva-export-reminder-focus";
const databases = testDatabaseFactory(DATABASE_NAME);

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  vi.mocked(saveExportReminderDismissedAt).mockClear();
  await databases.dispose();
});

async function renderReminder() {
  const db = databases.open();
  await addFinished(db);
  const user = userEvent.setup();
  render(
    withAppShell(
      <main>
        <ExportReminder />
        <h2 tabIndex={-1}>Start a workout</h2>
        <button type="button">Elsewhere</button>
      </main>,
      { db, storagePersistence: PERSISTED },
    ),
  );
  await findReminderBox();
  return { db, user };
}

const heading = () => screen.getByRole("heading", { level: 2 });
const elsewhere = () => screen.getByRole("button", { name: "Elsewhere" });
const link = () => screen.getByRole("link", { name: "Go to Backup" });

/** Waits for the tap's save to end and for what follows it. */
async function saveEnded() {
  await act(async () => {
    await vi.mocked(saveExportReminderDismissedAt).mock.results[0].value;
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("ExportReminder: focus after a slow Later", () => {
  it("leaves focus on the control the user moved to during the save", async () => {
    const { user } = await renderReminder();
    const held = await holdStore(DATABASE_NAME, "meta");
    await user.click(laterButton());

    elsewhere().focus();
    await act(() => held.release());
    await saveEnded();

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(document.activeElement).toBe(elsewhere());
  });

  it("moves focus from Go to Backup, inside the box, to the heading", async () => {
    const { user } = await renderReminder();
    const held = await holdStore(DATABASE_NAME, "meta");
    await user.click(laterButton());

    link().focus();
    await act(() => held.release());
    await saveEnded();

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(document.activeElement).toBe(heading());
  });

  it("focuses the heading when the box is gone before the save ends", async () => {
    const actual = await vi.importActual<
      typeof import("@/lib/db/saveExportReminderDismissedAt")
    >("@/lib/db/saveExportReminderDismissedAt");
    let finish = () => {};
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    vi.mocked(saveExportReminderDismissedAt).mockImplementationOnce(
      async (database, dismissedAt) => {
        await actual.saveExportReminderDismissedAt(database, dismissedAt);
        await gate;
      },
    );
    const { user } = await renderReminder();
    await user.click(laterButton());
    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(document.activeElement).toBe(document.body);

    finish();
    await saveEnded();

    expect(document.activeElement).toBe(heading());
  });

  it("focuses the heading when the save ends before the box is gone", async () => {
    vi.mocked(saveExportReminderDismissedAt).mockResolvedValueOnce(undefined);
    const { db, user } = await renderReminder();

    await user.click(laterButton());
    await saveEnded();

    expect(reminderBox()).not.toBeNull();
    expect(document.activeElement).toBe(heading());
    await act(async () => {
      await db.meta.put({
        key: "exportReminderDismissedAt",
        value: new Date().toISOString(),
      });
    });
    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(document.activeElement).toBe(heading());
  });
});
