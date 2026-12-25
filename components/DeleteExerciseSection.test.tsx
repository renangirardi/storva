import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  fixtureId,
  loadExercise,
  sessionRecord,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { expectLeadingActionIcon, expectNoIcon } from "@/testing/actionIcon";
import DeleteExerciseSection from "./DeleteExerciseSection";

const databases = testDatabaseFactory("storva-delete-section-test");

const CONFIRMATION =
  'Delete "Bench press"? This can\'t be undone. Past workouts in your history keep showing it.';
const IN_PROGRESS_MESSAGE =
  "This exercise is part of the workout in progress. Finish or discard that workout first.";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderSection(
  seed?: (db: StorvaDatabase, id: string) => Promise<unknown>,
) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  await seed?.(db, bench.id);
  const onDeleted = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <DeleteExerciseSection db={db} exercise={bench} onDeleted={onDeleted} />,
  );
  return { db, bench, onDeleted, user, ...view };
}

function deleteButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Delete exercise",
  });
}

describe("DeleteExerciseSection", () => {
  describe("when nothing uses the exercise (criterion 15)", () => {
    it("asks for confirmation with the exercise's name", async () => {
      const { user } = await renderSection();

      await user.click(deleteButton());

      expect((await screen.findByRole("dialog")).textContent).toContain(
        CONFIRMATION,
      );
    });

    it("starts focus on Cancel when the dialog opens (criterion 21)", async () => {
      const { user } = await renderSection();

      await user.click(deleteButton());

      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "Cancel" }),
        ),
      );
    });

    it("changes nothing on Cancel and returns focus to Delete exercise (criterion 21)", async () => {
      const { user, db, bench, onDeleted } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(deleteButton());
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(onDeleted).not.toHaveBeenCalled();
    });

    it("closes on Escape and returns focus to Delete exercise (criterion 21)", async () => {
      const { user, db, bench } = await renderSection();
      await user.click(deleteButton());
      const dialog = await screen.findByRole("dialog");

      // What a browser fires on Escape in a modal dialog (jsdom has none).
      fireEvent(dialog, new Event("cancel", { cancelable: true }));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(deleteButton());
      expect(await db.exercises.get(bench.id)).toEqual(bench);
    });

    it("deletes the record on Delete and hands back to the screen", async () => {
      const { user, db, bench, onDeleted } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
      expect(await db.exercises.get(bench.id)).toBeUndefined();
    });

    it("deletes once for a double tap on Delete", async () => {
      const { user, db, bench, onDeleted } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");
      const confirm = screen.getByRole("button", { name: "Delete" });

      // Both taps land before the delete can finish, as in a real double tap.
      // (user.dblClick let the first delete finish in between under load.)
      fireEvent.click(confirm);
      fireEvent.click(confirm);

      await waitFor(() => expect(onDeleted).toHaveBeenCalled());
      expect(onDeleted).toHaveBeenCalledTimes(1);
      expect(await db.exercises.get(bench.id)).toBeUndefined();
    });

    it("starts no second check when Delete exercise is pressed while the confirmed delete runs", async () => {
      const { user, db, bench, onDeleted } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");
      // Counts reads of the workouts store: each blocker check makes one.
      const workoutReads = vi.spyOn(db.workouts, "filter");

      // Both clicks land before the confirmed delete can finish. Delete
      // exercise stays enabled while the dialog is open; in a browser the
      // modal makes it inert, so this guard is a second line of defence.
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      fireEvent.click(deleteButton());

      await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
      expect(workoutReads).toHaveBeenCalledTimes(1);
      expect(await db.exercises.get(bench.id)).toBeUndefined();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("is allowed when only finished sessions use the exercise, leaving them unchanged (criterion 17)", async () => {
      const { user, db, bench, onDeleted } = await renderSection((db, id) =>
        db.workoutSessions.add(sessionRecord("s1", "finished", [id])),
      );
      const sessionsBefore = await db.workoutSessions.toArray();
      await user.click(deleteButton());
      await screen.findByRole("dialog");

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(onDeleted).toHaveBeenCalled());
      expect(await db.exercises.get(bench.id)).toBeUndefined();
      expect(await db.workoutSessions.toArray()).toEqual(sessionsBefore);
    });

    it("treats an exercise already deleted in another window as deleted", async () => {
      const { user, db, bench, onDeleted } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");
      await db.exercises.delete(bench.id);

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    });
  });

  describe("when something uses the exercise", () => {
    it("names the workout, deletes nothing and opens no dialog (criterion 16)", async () => {
      const { user, db, bench, onDeleted } = await renderSection((db, id) =>
        db.workouts.add(workoutRecord(fixtureId(), "Push day", [id])),
      );

      await user.click(deleteButton());

      expect((await screen.findByRole("alert")).textContent).toBe(
        "This exercise is used by these workouts: Push day. Remove it from them first.",
      );
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(onDeleted).not.toHaveBeenCalled();
    });

    it("lists several workouts A-Z", async () => {
      const { user } = await renderSection((db, id) =>
        db.workouts.bulkAdd([
          workoutRecord(fixtureId(), "Push day", [id]),
          workoutRecord(fixtureId(), "Full body", [id]),
        ]),
      );

      await user.click(deleteButton());

      expect((await screen.findByRole("alert")).textContent).toContain(
        "workouts: Full body, Push day.",
      );
    });

    it("explains the in-progress session and deletes nothing (criterion 17)", async () => {
      const { user, db, bench } = await renderSection((db, id) =>
        db.workoutSessions.add(sessionRecord("s1", "in-progress", [id])),
      );

      await user.click(deleteButton());

      expect((await screen.findByRole("alert")).textContent).toBe(
        IN_PROGRESS_MESSAGE,
      );
      expect(await db.exercises.get(bench.id)).toEqual(bench);
    });

    it("shows both lines when a workout and the in-progress session use it", async () => {
      const { user } = await renderSection(async (db, id) => {
        await db.workouts.add(workoutRecord(fixtureId(), "Push day", [id]));
        await db.workoutSessions.add(sessionRecord("s1", "in-progress", [id]));
      });

      await user.click(deleteButton());

      const paragraphs = (await screen.findByRole("alert")).querySelectorAll(
        "p",
      );
      expect(Array.from(paragraphs, (p) => p.textContent)).toEqual([
        "This exercise is used by these workouts: Push day. Remove it from them first.",
        IN_PROGRESS_MESSAGE,
      ]);
    });

    it("re-checks on confirm and blocks if a workout started using it while the dialog was open", async () => {
      const { user, db, bench, onDeleted } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");
      await db.workouts.add(workoutRecord(fixtureId(), "Push day", [bench.id]));

      await user.click(screen.getByRole("button", { name: "Delete" }));

      expect((await screen.findByRole("alert")).textContent).toContain(
        "Push day",
      );
      // The alert can show before the effect that closes the dialog has run.
      await act(async () => {});
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(onDeleted).not.toHaveBeenCalled();
    });

    it("clears the blocked message once the blocker is gone and the dialog opens", async () => {
      const workoutId = fixtureId();
      const { user, db } = await renderSection((db, id) =>
        db.workouts.add(workoutRecord(workoutId, "Push day", [id])),
      );
      await user.click(deleteButton());
      await screen.findByRole("alert");
      await db.workouts.delete(workoutId);

      await user.click(deleteButton());

      expect(await screen.findByRole("dialog")).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  it("shows a retry message when the database cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, db, onDeleted } = await renderSection();
    db.close();

    await user.click(deleteButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the exercise. Try again.",
    );
    expect(onDeleted).not.toHaveBeenCalled();
    expect(deleteButton().getAttribute("aria-disabled")).toBeNull();
  });

  describe("accessibility (criterion 21)", () => {
    it("has no detectable violations with the blocked message", async () => {
      const { user, container } = await renderSection((db, id) =>
        db.workouts.add(workoutRecord(fixtureId(), "Push day", [id])),
      );
      await user.click(deleteButton());
      await screen.findByRole("alert");

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations with the dialog open", async () => {
      const { user, container } = await renderSection();
      await user.click(deleteButton());
      await screen.findByRole("dialog");

      expect(await axe(container)).toHaveNoViolations();
    });
  });
});

describe("DeleteExerciseSection icons (ui-icons-actions-lists criteria 2 and 3)", () => {
  it("puts the delete icon first in Delete exercise, keeping its text and name", async () => {
    await renderSection();

    expectLeadingActionIcon(deleteButton(), "lucide-trash-2");
    expect(deleteButton().textContent).toBe("Delete exercise");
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

describe("DeleteExerciseSection icon while busy (ui-icons-actions-lists edge case)", () => {
  it("keeps the delete icon in currentColor while Delete exercise is disabled by its check", async () => {
    await renderSection();

    fireEvent.click(deleteButton());

    expect(deleteButton().getAttribute("aria-disabled")).toBe("true");
    expectLeadingActionIcon(deleteButton(), "lucide-trash-2");
    await screen.findByRole("dialog");
  });
});
