import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DELETE_UNREADABLE_WORKOUT,
  renderWorkoutEditScreen,
  unreadableWorkoutState,
  watchForWorkoutNotFound,
  workoutNameField,
} from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { deleteRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import { workoutSessionRecord } from "@/testing/workoutFixtures";
import {
  noItems,
  seedPlan,
  writeElsewhere,
  writeUnseen,
} from "@/testing/unreadableWorkoutFixtures";
import { waitForGone } from "@/testing/waits";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-editing, criterion 2: delete from the edit screen.
const DATABASE_NAME = "storva-edit-unreadable-workout-delete-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const CONFIRMATION =
  'Delete "Push day"? This can\'t be undone. Past sessions of this workout stay in your history.';
const IN_PROGRESS = "This workout is in progress. Finish or discard it first.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function openPushDay(change: object = {}) {
  const db = databases.open();
  const plan = await seedPlan(db);
  const record = { ...noItems(plan.pushDay), ...change };
  await writeElsewhere(db, record);
  const view = renderWorkoutEditScreen(db, `id=${plan.pushDay.id}`);
  await unreadableWorkoutState();
  const button = () =>
    screen.getByRole("button", { name: DELETE_UNREADABLE_WORKOUT });
  const stored = () => db.workouts.get(plan.pushDay.id);
  const startSession = () =>
    db.workoutSessions.add(
      workoutSessionRecord("s", "in-progress", plan.pushDay.id),
    );
  return { db, ...plan, record, button, stored, startSession, ...view };
}

type View = Awaited<ReturnType<typeof openPushDay>>;

async function openDialog({ user, button }: View) {
  await user.click(button());
  const dialog = await screen.findByRole("dialog");
  await act(async () => {});
  return dialog;
}

const confirmButton = () => screen.getByRole("button", { name: "Delete" });

describe("asking to delete from the unreadable state", () => {
  it("asks with the name, focus on Cancel; Cancel deletes nothing and returns focus", async () => {
    const view = await openPushDay();

    const dialog = await openDialog(view);

    expect(dialog.querySelector("p")?.textContent).toBe(CONFIRMATION);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);

    await view.user.click(cancel);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(view.button());
    expect(await view.stored()).toEqual(view.record);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("returns focus to the delete button on Escape, deleting nothing", async () => {
    const view = await openPushDay();
    const dialog = await openDialog(view);

    // What a browser fires on Escape in a modal dialog (jsdom has none).
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(view.button());
    expect(await view.stored()).toEqual(view.record);
  });

  it("asks about the workout that can't be read when it has no usable name", async () => {
    const view = await openPushDay({ name: {} });

    const dialog = await openDialog(view);

    expect(dialog.querySelector("p")?.textContent).toMatch(
      /^Delete the workout that can't be read\?/,
    );
  });
});

describe("Delete from the unreadable state", () => {
  it("removes that record only and goes to the list once, never saying not found", async () => {
    const view = await openPushDay();
    await openDialog(view);
    const seen = watchForWorkoutNotFound(view.container);

    await view.user.click(confirmButton());

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    // The screen leaves after the push; an empty `act` does not wait for it.
    await waitForGone(() => screen.queryByRole("button"));
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(await view.db.workouts.toArray()).toEqual([view.legs]);
    expect(seen.notFound).toBe(false);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("goes to the list once when the record was already gone", async () => {
    const view = await openPushDay();
    await openDialog(view);
    await deleteRawRecord(DATABASE_NAME, "workouts", view.pushDay.id);
    const seen = watchForWorkoutNotFound(view.container);

    await view.user.click(confirmButton());

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    await act(async () => {});
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(seen.notFound).toBe(false);
  });

  it("deletes and navigates once on a double tap", async () => {
    const view = await openPushDay();
    await openDialog(view);
    const store = spyOnStore("workouts", "delete");
    const confirm = confirmButton();

    // Both taps land before React has re-rendered the button as disabled.
    act(() => {
      fireEvent.click(confirm);
      fireEvent.click(confirm);
    });

    await waitFor(() => expect(routerPush).toHaveBeenCalled());
    await act(async () => {});
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(store.calls).toBe(1);
  });

  it("opens no dialog, deletes nothing and says why while its session is in progress", async () => {
    const view = await openPushDay();
    await view.startSession();

    await view.user.click(view.button());

    expect((await screen.findByRole("alert")).textContent).toBe(IN_PROGRESS);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(view.button());
    expect(await view.stored()).toEqual(view.record);
    expect(await view.db.workoutSessions.count()).toBe(1);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("keeps the record, closes the dialog and says why when the session started meanwhile", async () => {
    const view = await openPushDay();
    await openDialog(view);
    await view.startSession();

    await view.user.click(confirmButton());

    expect((await screen.findByRole("alert")).textContent).toBe(IN_PROGRESS);
    // The dialog hands focus back in an effect, after the alert is on screen.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(view.button());
    expect(await view.stored()).toEqual(view.record);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("keeps a record that became readable, closes the dialog and then opens the form", async () => {
    const view = await openPushDay();
    await openDialog(view);
    // Repaired elsewhere, before this window has heard of it.
    await writeUnseen(view.db, view.pushDay);

    await view.user.click(confirmButton());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(async () => {});
    expect(screen.getByText("Unreadable workout")).toBeTruthy();
    expect(await view.stored()).toEqual(view.pushDay);
    expect(routerPush).not.toHaveBeenCalled();

    // The change notification the other window's write would send.
    await writeElsewhere(view.db, view.pushDay);

    await screen.findByRole("textbox", { name: "Name" });
    expect(workoutNameField().value).toBe("Push day");
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("keeps the record and says so when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await openPushDay();
    await openDialog(view);
    const store = spyOnStore("workouts", "delete", () => true);

    await view.user.click(confirmButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the workout. Try again.",
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(store.failures).toBe(1);
    expect(document.activeElement).toBe(view.button());
    expect(routerPush).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await view.stored()).toEqual(view.record);
  });
});

describe("another window while the dialog is open", () => {
  it("shows the form, moves no focus and goes nowhere when it repairs the record", async () => {
    const view = await openPushDay();
    await openDialog(view);

    await writeElsewhere(view.db, view.pushDay);

    await screen.findByRole("textbox", { name: "Name" });
    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(document.body);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("says Workout not found. and goes nowhere when it deletes the record", async () => {
    const view = await openPushDay();
    await openDialog(view);

    await view.db.workouts.delete(view.pushDay.id);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("Unreadable workout")).toBeNull();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("deletes the text key 5 and leaves the number 5", async () => {
    const db = databases.open();
    const { pushDay } = await seedPlan(db);
    await db.workouts.clear();
    await writeElsewhere(db, { ...noItems(pushDay), id: 5 });
    await writeElsewhere(db, { ...noItems(pushDay), id: "5" });
    const { user } = renderWorkoutEditScreen(db, "id=5");
    await unreadableWorkoutState();
    await user.click(
      screen.getByRole("button", { name: DELETE_UNREADABLE_WORKOUT }),
    );
    await screen.findByRole("dialog");

    await user.click(confirmButton());

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await db.workouts.toCollection().primaryKeys()).toEqual([5]);
  });
});
