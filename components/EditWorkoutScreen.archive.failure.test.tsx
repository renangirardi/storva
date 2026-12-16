import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ARCHIVED_NOTE,
  DATABASE_NAME,
  NOW,
  archiveButton,
  deleteButton,
  nameField,
  openOtherWindow,
  renderScreen,
  unarchiveButton,
  registerArchiveScreenLifecycle,
} from "@/testing/editWorkoutArchiveHarness";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import { workoutSessionRecord } from "@/testing/workoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

registerArchiveScreenLifecycle();

// Feature Brief docs/features/workout-archive.md, criterion 2 (failures) and
// the edge cases (concurrency, not found, malformed data).

const IN_PROGRESS_DELETE =
  "This workout is in progress. Finish or discard it first.";

describe("EditWorkoutScreen archive failures (workout-archive criterion 2)", () => {
  it("shows the exact failure alert and leaves the record unchanged when archiving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, pushDay, user } = await renderScreen();
    vi.spyOn(db, "transaction").mockRejectedValue(new Error("write failed"));

    await user.click(archiveButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't archive the workout. Try again.",
    );
    vi.restoreAllMocks();
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    expect(screen.queryByText(ARCHIVED_NOTE)).toBeNull();
    expect(archiveButton()).toBeTruthy();
  });

  it("shows the unarchive failure alert and keeps the workout archived", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, pushDay, user } = await renderScreen({ archived: true });
    vi.spyOn(db, "transaction").mockRejectedValue(new Error("write failed"));

    await user.click(unarchiveButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't unarchive the workout. Try again.",
    );
    vi.restoreAllMocks();
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
    expect(screen.getByText(ARCHIVED_NOTE)).toBeTruthy();
  });

  it("logs a failed archive without the workout's name", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user } = await renderScreen();
    vi.spyOn(db, "transaction").mockRejectedValue(new TypeError("nope"));

    await user.click(archiveButton());
    await screen.findByRole("alert");

    const line = String(error.mock.calls.at(-1)?.[0]);
    expect(JSON.parse(line)).toMatchObject({
      level: "error",
      message: "Archiving a workout failed",
      context: { errorName: "TypeError" },
    });
    expect(line).not.toContain("Push day");
  });

  it("clears the failure alert when the next try works", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, db } = await renderScreen();
    const spy = vi
      .spyOn(db, "transaction")
      .mockRejectedValueOnce(new Error("write failed"));
    await user.click(archiveButton());
    await screen.findByRole("alert");
    spy.mockRestore();

    await user.click(archiveButton());

    await screen.findByText(ARCHIVED_NOTE);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("EditWorkoutScreen archive edge cases", () => {
  it("archives while the workout's session is in progress, with no message about the session", async () => {
    const { db, pushDay, user } = await renderScreen();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", pushDay.id),
    );
    await screen.findByText(/This workout is in progress/);

    await user.click(archiveButton());

    await screen.findByText(ARCHIVED_NOTE);
    expect(screen.queryByRole("alert")).toBeNull();
    expect((await db.workouts.get(pushDay.id))?.archivedAt).toBe(
      NOW.toISOString(),
    );
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("keeps unsaved form edits when archiving", async () => {
    const { user } = await renderScreen();
    await user.clear(nameField());
    await user.type(nameField(), "Half typed");

    await user.click(archiveButton());
    await screen.findByText(ARCHIVED_NOTE);

    expect(nameField().value).toBe("Half typed");
  });

  it("makes two fast taps one write", async () => {
    const { db, pushDay } = await renderScreen();
    const transaction = vi.spyOn(db, "transaction");

    fireEvent.click(archiveButton());
    fireEvent.click(archiveButton());

    await screen.findByText(ARCHIVED_NOTE);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect((await db.workouts.get(pushDay.id))?.archivedAt).toBe(
      NOW.toISOString(),
    );
  });

  it("updates the note and label live when another window archives it", async () => {
    const { pushDay } = await renderScreen();
    const otherWindow = openOtherWindow();

    await otherWindow.workouts.update(pushDay.id, {
      archivedAt: "2026-12-16T09:00:00.000Z",
    });

    expect(await screen.findByText(ARCHIVED_NOTE)).toBeTruthy();
    expect(unarchiveButton()).toBeTruthy();
  });

  it("updates the note and label live when another window unarchives it", async () => {
    const { pushDay } = await renderScreen({ archived: true });
    const otherWindow = openOtherWindow();
    await screen.findByText(ARCHIVED_NOTE);

    await otherWindow.workouts.update(pushDay.id, { archivedAt: undefined });

    await waitFor(() => expect(screen.queryByText(ARCHIVED_NOTE)).toBeNull());
    expect(archiveButton()).toBeTruthy();
  });

  it("shows nothing and changes nothing when the stale Archive label is tapped after another window archived it", async () => {
    const { db, pushDay, user } = await renderScreen();
    // A raw write bypasses change tracking, so this window keeps the stale label.
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...pushDay,
      archivedAt: "2026-12-16T09:00:00.000Z",
    });

    await user.click(archiveButton());

    expect(screen.queryByRole("alert")).toBeNull();
    expect((await db.workouts.get(pushDay.id))?.archivedAt).toBe(
      "2026-12-16T09:00:00.000Z",
    );
  });

  it("shows Workout not found. when the workout was deleted in another window before Archive was tapped", async () => {
    const { user, pushDay } = await renderScreen();
    await deleteRawRecord(DATABASE_NAME, "workouts", pushDay.id);

    await user.click(archiveButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
  });

  it("shows an archive alert and a Delete alert together without either clearing the other", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, pushDay, user } = await renderScreen();
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", pushDay.id),
    );
    await screen.findByText(/This workout is in progress/);
    const transaction = vi
      .spyOn(db, "transaction")
      .mockRejectedValueOnce(new Error("write failed"));
    await user.click(archiveButton());
    await screen.findByText("Couldn't archive the workout. Try again.");
    transaction.mockRestore();

    await user.click(deleteButton());

    await screen.findByText(IN_PROGRESS_DELETE);
    const alerts = screen.getAllByRole("alert");
    expect(alerts.map((alert) => alert.textContent)).toEqual([
      "Couldn't archive the workout. Try again.",
      IN_PROGRESS_DELETE,
    ]);
    expect(alerts[0]).not.toBe(alerts[1]);

    await user.click(archiveButton());
    await screen.findByText(ARCHIVED_NOTE);
    expect(
      screen.queryByText("Couldn't archive the workout. Try again."),
    ).toBeNull();
    expect(screen.getByText(IN_PROGRESS_DELETE)).toBeTruthy();
  });

  it("treats a malformed stored archivedAt as archived and unarchive removes it", async () => {
    const { db, pushDay, user } = await renderScreen();
    const otherWindow = openOtherWindow();
    await otherWindow.workouts.update(pushDay.id, { archivedAt: "garbage" });
    await screen.findByText(ARCHIVED_NOTE);

    await user.click(unarchiveButton());

    await waitFor(() => expect(screen.queryByText(ARCHIVED_NOTE)).toBeNull());
    expect(
      "archivedAt" in ((await db.workouts.get(pushDay.id)) as object),
    ).toBe(false);
  });
});
