import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, vi, type Mock } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import { historyPushDay } from "./historyFixtures";
import { setDeviceClock } from "./sessionFixtures";

// Helpers for tests of the export reminder (docs/features/export-reminder.md).

export const REMINDER_TEXT =
  "You have workouts that haven't been backed up from this device.";

export const PERSISTED: StoragePersistenceState = {
  persisted: true,
  supported: true,
  checkedAt: "2026-12-24T11:00:00.000Z",
};

export const NOT_PERSISTED: StoragePersistenceState = {
  ...PERSISTED,
  persisted: false,
};

export const NOW = new Date("2026-12-24T12:00:00.000Z");

const DAY_MS = 24 * 60 * 60 * 1000;

export const daysFromNow = (days: number) =>
  new Date(NOW.getTime() + days * DAY_MS);

/** Fakes only `Date`; the caller restores it with `vi.useRealTimers()`. */
export const setNow = (date: Date = NOW) => setDeviceClock(date);

/** Adds one finished session, started an hour before it finished. */
export async function addFinished(
  db: StorvaDatabase,
  finishedAt: Date = daysFromNow(-1),
) {
  const { session } = historyPushDay({
    startedAt: new Date(finishedAt.getTime() - 60 * 60 * 1000),
    finishedAt,
  });
  await db.workoutSessions.add(session);
  return session;
}

/** The reminder's `role="status"` box, or `null`. */
export const reminderBox = () =>
  screen.queryByText(REMINDER_TEXT)?.closest("[role='status']") ?? null;

export async function findReminderBox(): Promise<HTMLElement> {
  const text = await screen.findByText(REMINDER_TEXT);
  return text.closest("[role='status']") as HTMLElement;
}

export const laterButton = () =>
  screen.getByRole("button", { name: "Later" }) as HTMLButtonElement;

/**
 * The positive signal before asserting the box is absent: waits until the
 * reminder's read has finished and React has taken its result. `read` is the
 * spied `readExportReminderRecords` (`vi.mock(..., { spy: true })`).
 */
export async function reminderRead(read: unknown) {
  const spied = read as Mock;
  await waitFor(() => {
    expect(spied.mock.settledResults.at(-1)?.type).toBe("fulfilled");
  });
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

/**
 * Call before rendering. The returned wait ends once the reminder listens for a
 * return to the foreground; a return before that is lost.
 */
export function watchForReturnListener() {
  const listen = vi.spyOn(document, "addEventListener");
  return () =>
    waitFor(() =>
      expect(listen).toHaveBeenCalledWith(
        "visibilitychange",
        expect.any(Function),
      ),
    );
}

/** The app comes back to the foreground (or goes to the background). */
export function changeVisibility(state: "visible" | "hidden" = "visible") {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  fireEvent(document, new Event("visibilitychange"));
}
