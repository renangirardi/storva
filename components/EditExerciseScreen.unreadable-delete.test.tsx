import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DELETE_UNREADABLE,
  nameField,
  renderEditScreen,
  unreadableState,
} from "@/testing/editExerciseHarness";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  deleteRawRecord,
  putRawRecord,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { waitForGone } from "@/testing/waits";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, criterion 2: delete from the edit screen.
const DATABASE_NAME = "storva-edit-unreadable-delete-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const CONFIRMATION =
  'Delete "Bench press"? This can\'t be undone. Past workouts in your history keep showing it.';

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function openBench() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  const record = withNullMeasurement(bench);
  await addRawExercises(db, record, squat);
  const view = renderEditScreen(db, `id=${bench.id}`);
  await unreadableState();
  const button = () => screen.getByRole("button", { name: DELETE_UNREADABLE });
  return { db, bench, squat, record, button, ...view };
}

type View = Awaited<ReturnType<typeof openBench>>;

async function openDialog({ user, button }: View) {
  await user.click(button());
  const dialog = await screen.findByRole("dialog");
  await act(async () => {});
  return dialog;
}

const confirmButton = () => screen.getByRole("button", { name: "Delete" });

/** Records whether `Exercise not found.` was ever rendered, even briefly. */
function watchForNotFound(container: Element) {
  const seen = { notFound: false };
  const observer = new MutationObserver(() => {
    seen.notFound ||= container.textContent!.includes("Exercise not found.");
  });
  observer.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  return seen;
}

describe("delete from the unreadable state", () => {
  it("asks with the name, focus on Cancel; Cancel deletes nothing and returns focus", async () => {
    const view = await openBench();

    const dialog = await openDialog(view);

    expect(dialog.querySelector("p")?.textContent).toBe(CONFIRMATION);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);

    await view.user.click(cancel);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(view.button());
    expect(await view.db.exercises.count()).toBe(2);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("returns focus to the delete button on Escape", async () => {
    const view = await openBench();
    const dialog = await openDialog(view);

    // What a browser fires on Escape in a modal dialog (jsdom has none).
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(view.button());
    expect(await view.db.exercises.count()).toBe(2);
  });

  it("removes that record only and goes to the list once, never saying not found", async () => {
    const view = await openBench();
    await openDialog(view);
    const seen = watchForNotFound(view.container);

    await view.user.click(confirmButton());

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    // The screen leaves after the push; an empty `act` does not wait for it.
    await waitForGone(() => screen.queryByRole("button"));
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(await view.db.exercises.toArray()).toEqual([view.squat]);
    expect(seen.notFound).toBe(false);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("goes to the list once when the record was already gone", async () => {
    const view = await openBench();
    await openDialog(view);
    await deleteRawRecord(DATABASE_NAME, "exercises", view.bench.id);
    const seen = watchForNotFound(view.container);

    await view.user.click(confirmButton());

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    await act(async () => {});
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(seen.notFound).toBe(false);
  });

  it("deletes and navigates once on a double tap", async () => {
    const view = await openBench();
    await openDialog(view);
    const store = spyOnStore("exercises", "delete");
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

  it("opens no dialog, deletes nothing and says why when Push day uses it", async () => {
    const view = await openBench();
    await view.db.workouts.add(storedWorkout("Push day", [view.bench.id]));

    await view.user.click(view.button());

    const alert = await screen.findByRole("alert");
    expect(
      Array.from(alert.querySelectorAll("p"), (p) => p.textContent),
    ).toEqual([
      "This exercise is used by these workouts: Push day. Remove it from them first.",
      'It shows there as "Unreadable exercise".',
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await view.db.exercises.count()).toBe(2);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("keeps a record that became readable, closes the dialog and then opens the form", async () => {
    const view = await openBench();
    await openDialog(view);
    // Repaired elsewhere, before this window has heard of it.
    await putRawRecord(DATABASE_NAME, "exercises", { ...view.bench });

    await view.user.click(confirmButton());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(async () => {});
    expect(screen.getByText("Unreadable exercise")).toBeTruthy();
    expect(await view.db.exercises.get(view.bench.id)).toEqual(view.bench);
    expect(routerPush).not.toHaveBeenCalled();

    // The change notification the other window's write would send.
    await view.db.exercises.put(view.bench);

    await screen.findByRole("textbox", { name: "Name" });
    expect(nameField().value).toBe("Bench press");
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("keeps the record and says so when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await openBench();
    await openDialog(view);
    const store = spyOnStore("exercises", "delete", () => true);

    await view.user.click(confirmButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the exercise. Try again.",
    );
    expect(store.failures).toBe(1);
    // The dialog closes in an effect, which can run after the alert shows.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(routerPush).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await view.db.exercises.get(view.bench.id)).toEqual(view.record);
  });

  it("drops the dialog and moves no focus when repaired while it is open", async () => {
    const view = await openBench();
    await openDialog(view);

    await view.db.exercises.put(view.bench);

    await screen.findByRole("textbox", { name: "Name" });
    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it("says Exercise not found. when another window deletes it", async () => {
    const view = await openBench();

    await view.db.exercises.delete(view.bench.id);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Exercise not found.",
    );
    expect(screen.queryByText("Unreadable exercise")).toBeNull();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("deletes the text key 5 and leaves the number 5", async () => {
    const db = databases.open();
    const five = (id: unknown) => ({
      ...loadExercise("Five"),
      id,
      measurement: null,
    });
    await addRawExercises(db, five(5), five("5"));
    const { user } = renderEditScreen(db, "id=5");
    await unreadableState();
    await user.click(screen.getByRole("button", { name: DELETE_UNREADABLE }));
    await screen.findByRole("dialog");

    await user.click(confirmButton());

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await db.exercises.toCollection().primaryKeys()).toEqual([5]);
  });
});
