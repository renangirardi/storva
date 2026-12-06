import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Workout } from "@/lib/domain/workout";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout, workoutSessionRecord } from "@/testing/workoutFixtures";
import { expectLeadingActionIcon, expectNoIcon } from "@/testing/actionIcon";
import DeleteWorkoutSection from "./DeleteWorkoutSection";

const databases = testDatabaseFactory("storva-delete-workout-section-test");

const CONFIRMATION =
  'Delete "Push day"? This can\'t be undone. Past sessions of this workout stay in your history.';
const IN_PROGRESS = "This workout is in progress. Finish or discard it first.";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderSection(
  seed?: (db: StorvaDatabase, workout: Workout) => Promise<unknown>,
) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  const workout = storedWorkout("Push day", [bench.id]);
  await db.workouts.add(workout);
  await seed?.(db, workout);
  const onDeleted = vi.fn();
  const onNotFound = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <DeleteWorkoutSection
      db={db}
      workout={workout}
      onDeleted={onDeleted}
      onNotFound={onNotFound}
    />,
  );
  return { db, bench, workout, onDeleted, onNotFound, user, ...view };
}

function deleteButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Delete workout",
  });
}

describe("DeleteWorkoutSection", () => {
  it("asks for confirmation with the workout's name (criterion 16)", async () => {
    const { user } = await renderSection();

    await user.click(deleteButton());

    expect((await screen.findByRole("dialog")).textContent).toContain(
      CONFIRMATION,
    );
  });

  it("changes nothing on Cancel and returns focus (criterion 16)", async () => {
    const { user, db, workout, onDeleted } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(deleteButton());
    expect(await db.workouts.get(workout.id)).toEqual(workout);
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("deletes on Delete, leaving the exercise unchanged (criterion 16)", async () => {
    const { user, db, workout, bench, onDeleted } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");

    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(await db.workouts.get(workout.id)).toBeUndefined();
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("is blocked by an in-progress session of this workout (criterion 17)", async () => {
    const { user, db, workout } = await renderSection((db, workout) =>
      db.workoutSessions.add(
        workoutSessionRecord("s1", "in-progress", workout.id),
      ),
    );

    await user.click(deleteButton());

    expect((await screen.findByRole("alert")).textContent).toBe(IN_PROGRESS);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.workouts.get(workout.id)).toEqual(workout);
  });

  it("is blocked when a session starts while the dialog is open", async () => {
    const { user, db, workout, onDeleted } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");
    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", workout.id),
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(IN_PROGRESS);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(await db.workouts.get(workout.id)).toEqual(workout);
  });

  it("reports a workout already deleted in another window", async () => {
    const { user, db, workout, onNotFound, onDeleted } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");
    await db.workouts.delete(workout.id);

    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onNotFound).toHaveBeenCalledTimes(1));
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("deletes once for a double tap on Delete", async () => {
    const { user, db, workout, onDeleted } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");
    const confirm = screen.getByRole("button", { name: "Delete" });

    // Both taps land before the delete can finish, as in a real double tap.
    // (user.dblClick can let the first delete finish in between under load.)
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(await db.workouts.get(workout.id)).toBeUndefined();
  });

  it("shows a message when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, db } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");
    db.close();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the workout. Try again.",
    );
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container, user } = await renderSection((db, workout) =>
      db.workoutSessions.add(
        workoutSessionRecord("s1", "in-progress", workout.id),
      ),
    );
    await user.click(deleteButton());
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("DeleteWorkoutSection icons (ui-icons-actions-lists criteria 2 and 3)", () => {
  it("puts the delete icon first in Delete workout, keeping its text and name", async () => {
    await renderSection();

    expectLeadingActionIcon(deleteButton(), "lucide-trash-2");
    expect(deleteButton().textContent).toBe("Delete workout");
  });

  it("puts the delete icon first in the dialog's Delete and none in Cancel", async () => {
    const { user } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");

    const confirm = screen.getByRole("button", { name: "Delete" });
    expectLeadingActionIcon(confirm, "lucide-trash-2");
    expect(confirm.textContent).toBe("Delete");
    expectNoIcon(screen.getByRole("button", { name: "Cancel" }));
  });
});
