import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DELETE_UNREADABLE } from "@/testing/editExerciseHarness";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { putRawRecord } from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import EditUnreadableExercise from "./EditUnreadableExercise";

const DATABASE_NAME = "storva-edit-unreadable-component-test";
const databases = testDatabaseFactory(DATABASE_NAME);

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderState(replacedForm: boolean) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await addRawExercises(db, withNullMeasurement(bench));
  const onDeleted = vi.fn();
  const user = userEvent.setup();
  render(
    <EditUnreadableExercise
      db={db}
      exercise={{ key: bench.id, name: bench.name }}
      replacedForm={replacedForm}
      onDeleted={onDeleted}
    />,
  );
  return { db, bench, onDeleted, user };
}

async function confirmDelete(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: DELETE_UNREADABLE }));
  await screen.findByRole("dialog");
  await user.click(screen.getByRole("button", { name: "Delete" }));
}

describe("EditUnreadableExercise", () => {
  it("focuses its label when it replaced a form", async () => {
    await renderState(true);

    expect(document.activeElement).toBe(
      screen.getByText("Unreadable exercise"),
    );
  });

  it("moves no focus when it did not replace a form", async () => {
    await renderState(false);

    expect(document.activeElement).toBe(document.body);
  });

  it("reports the record deleted", async () => {
    const { user, onDeleted } = await renderState(false);

    await confirmDelete(user);

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });

  it("does not report a delete when the record became readable", async () => {
    const { db, bench, user, onDeleted } = await renderState(false);
    await putRawRecord(DATABASE_NAME, "exercises", { ...bench });

    await confirmDelete(user);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(async () => {});
    expect(onDeleted).not.toHaveBeenCalled();
    expect(await db.exercises.count()).toBe(1);
  });
});
