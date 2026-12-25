import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteHistoryEntry } from "@/lib/db/deleteHistoryEntry";
import { finishWorkoutSession } from "@/lib/db/finishWorkoutSession";
import { readExportReminderRecords } from "@/lib/db/readExportReminderRecords";
import { saveLastExportAt } from "@/lib/db/saveLastExportAt";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addFinished,
  changeVisibility,
  daysFromNow,
  findReminderBox,
  laterButton,
  NOW,
  PERSISTED,
  reminderBox,
  reminderRead,
  setNow,
  watchForReturnListener,
} from "@/testing/exportReminderScreen";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import ExportReminder from "./ExportReminder";

vi.mock("@/lib/db/readExportReminderRecords", { spy: true });

const DATABASE_NAME = "storva-export-reminder-live";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindows: StorvaDatabase[] = [];

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(readExportReminderRecords).mockClear();
  otherWindows.forEach((db) => db.close());
  otherWindows = [];
  await databases.dispose();
});

/** A second connection to the same database, as another window holds. */
function otherWindow() {
  const db = new StorvaDatabase({ name: DATABASE_NAME });
  otherWindows.push(db);
  return db;
}

function renderReminder(db: StorvaDatabase) {
  return render(
    withAppShell(<ExportReminder />, { db, storagePersistence: PERSISTED }),
  );
}

const gone = () => waitFor(() => expect(reminderBox()).toBeNull());

async function renderShown() {
  const db = databases.open();
  const session = await addFinished(db, daysFromNow(-1));
  renderReminder(db);
  const box = await findReminderBox();
  return { db, session, box };
}

describe("ExportReminder stays current (criterion 5)", () => {
  it("goes when another window exports", async () => {
    setNow();
    await renderShown();

    await act(() => saveLastExportAt(otherWindow(), NOW.toISOString()));

    await gone();
  });

  it("goes when another window deletes the only finished workout", async () => {
    setNow();
    const { session } = await renderShown();

    await act(() => deleteHistoryEntry(otherWindow(), session.id));

    await gone();
  });

  it("appears when another window finishes the first workout", async () => {
    setNow();
    const db = databases.open();
    const { session } = await seedPushDaySession(db, daysFromNow(-0.1));
    renderReminder(db);
    await reminderRead(readExportReminderRecords);
    expect(reminderBox()).toBeNull();

    await act(() => finishWorkoutSession(otherWindow(), session.id, NOW));

    expect(await findReminderBox()).toBeTruthy();
  });

  it("appears when the workout started last is finished after older ones were exported", async () => {
    setNow();
    const db = databases.open();
    await addFinished(db, daysFromNow(-30));
    const { session } = await seedPushDaySession(db, daysFromNow(-0.1));
    await saveLastExportAt(db, daysFromNow(-20).toISOString());
    renderReminder(db);
    await reminderRead(readExportReminderRecords);
    expect(reminderBox()).toBeNull();

    await act(() => finishWorkoutSession(otherWindow(), session.id, NOW));

    expect(await findReminderBox()).toBeTruthy();
  });

  it("goes when the newer workout is deleted and only an exported one is left", async () => {
    setNow();
    const db = databases.open();
    await addFinished(db, daysFromNow(-30));
    const newer = await addFinished(db, daysFromNow(-1));
    await saveLastExportAt(db, daysFromNow(-20).toISOString());
    renderReminder(db);
    await findReminderBox();

    await act(() => deleteHistoryEntry(otherWindow(), newer.id));

    await gone();
  });

  it("appears on return to the foreground two days after a 13-day-old export", async () => {
    setNow();
    const db = databases.open();
    await saveLastExportAt(db, daysFromNow(-13).toISOString());
    await addFinished(db, daysFromNow(-1));
    const listening = watchForReturnListener();
    renderReminder(db);
    await reminderRead(readExportReminderRecords);
    // Without the reminder's listener, the return to the foreground is lost.
    await listening();
    expect(reminderBox()).toBeNull();

    vi.setSystemTime(daysFromNow(2));
    changeVisibility();

    expect(await findReminderBox()).toBeTruthy();
  });

  it("keeps the same element and the focus on Later on return to the foreground", async () => {
    setNow();
    const { box } = await renderShown();
    const later = laterButton();
    later.focus();

    changeVisibility("hidden");
    vi.setSystemTime(daysFromNow(1));
    changeVisibility("visible");

    expect(reminderBox()).toBe(box);
    expect(laterButton()).toBe(later);
    expect(document.activeElement).toBe(later);
  });

  it("keeps the same element and focus when another finished workout arrives", async () => {
    setNow();
    const { box } = await renderShown();
    laterButton().focus();
    vi.mocked(readExportReminderRecords).mockClear();

    await act(() => addFinished(otherWindow(), NOW).then(() => undefined));
    await waitFor(() => expect(readExportReminderRecords).toHaveBeenCalled());
    await reminderRead(readExportReminderRecords);

    expect(screen.getByRole("status")).toBe(box);
    expect(document.activeElement).toBe(laterButton());
  });
});
