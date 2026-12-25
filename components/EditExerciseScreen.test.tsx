import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { Exercise } from "@/lib/domain/exercise";
import { withAppShell } from "@/testing/appShellContext";
import {
  durationExercise,
  FIXTURE_CREATED_AT,
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import { waitForGone } from "@/testing/waits";
import EditExerciseScreen from "./EditExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-edit-exercise-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const EDITED_AT = new Date("2026-02-02T08:00:00.000Z");

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

function field(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name });
}

async function replaceText(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  text: string,
) {
  await user.clear(field(label));
  await user.type(field(label), text);
}

async function renderScreen(query: string, ...exercises: Exercise[]) {
  const db = databases.open(() => EDITED_AT);
  // Setup only: every exercise is linked to the seeded `Peito` group, set on
  // the fixture itself so a test can compare against it.
  const peito = await seededGroupId(db);
  for (const exercise of exercises) {
    exercise.muscleGroupIds = [peito];
  }
  await db.exercises.bulkAdd(exercises);
  setSearchParams(query);
  const user = userEvent.setup();
  const view = render(withAppShell(<EditExerciseScreen />, { db }));
  return { db, user, ...view };
}

async function renderEditing(exercise: Exercise, ...others: Exercise[]) {
  const view = await renderScreen(`id=${exercise.id}`, exercise, ...others);
  await screen.findByRole("textbox", { name: "Name" });
  return view;
}

describe("EditExerciseScreen", () => {
  it("renders nothing until the database is open", () => {
    setSearchParams("id=any");

    const { container } = render(
      withAppShell(<EditExerciseScreen />, { db: null }),
    );

    expect(container.innerHTML).toBe("");
  });

  it("opens with the stored values", async () => {
    await renderEditing(
      loadExercise("Bench press", { loadKg: 12.5, reps: 8, restSec: 120 }),
    );

    expect({
      name: field("Name").value,
      load: field("Default load (kg)").value,
      reps: field("Default reps").value,
      rest: field("Rest (seconds)").value,
    }).toEqual({ name: "Bench press", load: "12.5", reps: "8", rest: "120" });
  });

  it("opens a duration-based exercise with its minutes and seconds", async () => {
    await renderEditing(durationExercise("Plank", { durationSec: 95 }));

    expect([field("Minutes").value, field("Seconds").value]).toEqual([
      "1",
      "35",
    ]);
  });

  it("shows the kind as text with no control to change it (criterion 9)", async () => {
    await renderEditing(loadExercise("Bench press"));

    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(screen.getByText("Load (kg and reps)")).toBeTruthy();
  });

  it("saves the edit, keeping id, createdAt and kind and moving updatedAt forward (criterion 9)", async () => {
    const bench = loadExercise("Bench press");
    const { db, user } = await renderEditing(bench);
    await replaceText(user, "Name", "Bench Press (flat)");
    await replaceText(user, "Default load (kg)", "12");
    await replaceText(user, "Rest (seconds)", "120");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await db.exercises.get(bench.id)).toEqual({
      id: bench.id,
      name: "Bench Press (flat)",
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 10 },
      defaultRestSec: 120,
      muscleGroupIds: bench.muscleGroupIds,
      createdAt: FIXTURE_CREATED_AT,
      updatedAt: EDITED_AT.toISOString(),
    });
  });

  it("accepts renaming to its own name with different casing (criterion 13)", async () => {
    const bench = loadExercise("Bench press");
    const { db, user } = await renderEditing(bench, loadExercise("Squat"));
    await replaceText(user, "Name", "Bench Press");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect((await db.exercises.get(bench.id))?.name).toBe("Bench Press");
  });

  it("refuses another exercise's name and writes nothing", async () => {
    const bench = loadExercise("Bench press");
    const { db, user } = await renderEditing(bench, loadExercise("Squat"));
    await replaceText(user, "Name", "squat");

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "An exercise with this name already exists.",
    );
    expect(await db.exercises.get(bench.id)).toEqual(bench);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("returns to the list and writes nothing when saved with no changes", async () => {
    const bench = loadExercise("Bench press");
    const { db, user } = await renderEditing(bench);

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  describe("unknown or missing id (criterion 18)", () => {
    it("shows Exercise not found. when there is no id, and writes nothing", async () => {
      const bench = loadExercise("Bench press");
      const { db } = await renderScreen("", bench);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Exercise not found.",
      );
      expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
      expect(await db.exercises.toArray()).toEqual([bench]);
    });

    it("shows Exercise not found. for an unknown id, and writes nothing", async () => {
      const bench = loadExercise("Bench press");
      const { db } = await renderScreen("id=no-such-id", bench);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Exercise not found.",
      );
      expect(await db.exercises.toArray()).toEqual([bench]);
    });

    it("switches to Exercise not found. when another window deletes the exercise", async () => {
      const bench = loadExercise("Bench press");
      const { db } = await renderEditing(bench);

      await db.exercises.delete(bench.id);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Exercise not found.",
      );
      expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
    });
  });

  describe("a change made in another window that this one has not seen yet", () => {
    // Raw IndexedDB writes bypass Dexie's change tracking, so this window's
    // live queries keep showing the old data, as they do until another
    // window's change notification arrives.

    it("shows Exercise not found. on Save after the exercise was deleted elsewhere, and writes nothing", async () => {
      const bench = loadExercise("Bench press");
      const squat = loadExercise("Squat");
      const { db, user } = await renderEditing(bench, squat);
      await deleteRawRecord(DATABASE_NAME, "exercises", bench.id);
      await replaceText(user, "Name", "Incline press");

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Exercise not found.",
      );
      expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
      expect(await db.exercises.toArray()).toEqual([squat]);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("shows Exercise not found. on Save when the stored kind changed elsewhere, and writes nothing", async () => {
      const bench = loadExercise("Bench press");
      const { db, user } = await renderEditing(bench);
      const replaced = durationExercise("Bench press", { id: bench.id });
      await putRawRecord(DATABASE_NAME, "exercises", { ...replaced });

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Exercise not found.",
      );
      expect(await db.exercises.get(bench.id)).toEqual(replaced);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("shows the duplicate-name error when the write finds a name created elsewhere, and writes nothing", async () => {
      const bench = loadExercise("Bench press");
      const { db, user } = await renderEditing(bench);
      const squat = loadExercise("Squat");
      await putRawRecord(DATABASE_NAME, "exercises", { ...squat });
      await replaceText(user, "Name", "SQUAT");

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "An exercise with this name already exists.",
      );
      expect(document.activeElement).toBe(field("Name"));
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(await db.exercises.count()).toBe(2);
      expect(routerPush).not.toHaveBeenCalled();
    });
  });

  it("shows a load error when the exercise cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    // Storage failing underneath (IndexedDB is the external boundary here).
    vi.spyOn(db.exercises, "get").mockRejectedValue(new Error("Read failed"));
    setSearchParams("id=any");

    render(withAppShell(<EditExerciseScreen />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load this exercise. Reload storva to try again.",
    );
  });

  describe("delete (criterion 15)", () => {
    it("deletes after confirmation and returns to the list without flashing Exercise not found.", async () => {
      const bench = loadExercise("Bench press");
      const { db, user } = await renderEditing(bench);
      await user.click(screen.getByRole("button", { name: "Delete exercise" }));
      await screen.findByRole("dialog");

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() =>
        expect(routerPush).toHaveBeenCalledWith("/exercises"),
      );
      expect(await db.exercises.get(bench.id)).toBeUndefined();
      expect(screen.queryByText("Exercise not found.")).toBeNull();
    });

    it("leaves no Delete to tap again once the exercise is deleted", async () => {
      // DeleteExerciseSection keeps its dialog open after a delete; the
      // screen leaving is what stops a later tap from deleting twice.
      const { user } = await renderEditing(loadExercise("Bench press"));
      await user.click(screen.getByRole("button", { name: "Delete exercise" }));
      await screen.findByRole("dialog");

      await user.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(1));
      await waitForGone(() => screen.queryByRole("button", { name: "Delete" }));
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  describe("accessibility (criterion 21)", () => {
    it("has no detectable violations on the edit form", async () => {
      const { container } = await renderEditing(loadExercise("Bench press"));

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations with the delete dialog open", async () => {
      const { container, user } = await renderEditing(
        loadExercise("Bench press"),
      );
      await user.click(screen.getByRole("button", { name: "Delete exercise" }));
      await screen.findByRole("dialog");

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations on Exercise not found.", async () => {
      const { container } = await renderScreen("id=no-such-id");
      await screen.findByRole("alert");

      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
