import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DELETE_UNREADABLE_WORKOUT } from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import EditUnreadableWorkout from "./EditUnreadableWorkout";

const DATABASE_NAME = "storva-edit-unreadable-workout-component-test";
const databases = testDatabaseFactory(DATABASE_NAME);

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderState(replacedForm: boolean) {
  const db = databases.open();
  const pushDay = storedWorkout("Push day", []);
  await db.workouts.add(withoutItems("Push day", pushDay.id));
  const onDeleted = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <EditUnreadableWorkout
      db={db}
      workout={{ key: pushDay.id, name: "Push day" }}
      replacedForm={replacedForm}
      onDeleted={onDeleted}
    />,
  );
  return { db, id: pushDay.id, onDeleted, user, ...view };
}

type User = ReturnType<typeof userEvent.setup>;

async function openDialog(user: User) {
  await user.click(
    screen.getByRole("button", { name: DELETE_UNREADABLE_WORKOUT }),
  );
  await screen.findByRole("dialog");
}

const confirm = (user: User) =>
  user.click(screen.getByRole("button", { name: "Delete" }));

describe("EditUnreadableWorkout", () => {
  it("focuses its label when it replaced a form", async () => {
    await renderState(true);

    expect(document.activeElement).toBe(screen.getByText("Unreadable workout"));
  });

  it("moves no focus when it did not replace a form", async () => {
    await renderState(false);

    expect(document.activeElement).toBe(document.body);
  });

  it("reports the record deleted", async () => {
    const { user, onDeleted } = await renderState(false);
    await openDialog(user);

    await confirm(user);

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });

  it("reports a record that was already gone as deleted", async () => {
    const { id, user, onDeleted } = await renderState(false);
    await openDialog(user);
    await deleteRawRecord(DATABASE_NAME, "workouts", id);

    await confirm(user);

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });

  it("does not report a delete when the record became readable", async () => {
    const { db, id, user, onDeleted } = await renderState(false);
    await openDialog(user);
    const repaired = storedWorkout(
      "Push day",
      ["00000000-0000-4000-8000-0000000000e1"],
      { id },
    );
    await putRawRecord(DATABASE_NAME, "workouts", { ...repaired });

    await confirm(user);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(async () => {});
    expect(onDeleted).not.toHaveBeenCalled();
    expect(await db.workouts.count()).toBe(1);
  });

  it("does not report a delete when it leaves with the dialog open", async () => {
    const { user, onDeleted, unmount } = await renderState(false);
    await openDialog(user);

    unmount();

    expect(onDeleted).not.toHaveBeenCalled();
  });
});
