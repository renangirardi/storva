import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
  UUID_PATTERN,
} from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import NewWorkoutScreen from "./NewWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-new-workout-screen-test";
const databases = testDatabaseFactory(DATABASE_NAME);

/** Types the name, then adds each exercise through the picker and closes it. */
async function fillAndPick(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  exerciseNames: readonly string[],
) {
  await user.type(await screen.findByRole("textbox", { name: "Name" }), name);
  await user.click(screen.getByRole("button", { name: "Add exercise" }));
  const dialog = within(screen.getByRole("dialog"));
  for (const exerciseName of exerciseNames) {
    await user.click(
      dialog.getByRole("button", { name: new RegExp(`^${exerciseName}`) }),
    );
  }
  await user.click(dialog.getByRole("button", { name: "Done" }));
}

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderScreen(seedExercises = true) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const running = durationExercise("Running");
  if (seedExercises) {
    await db.exercises.bulkAdd([bench, running]);
  }
  const user = userEvent.setup();
  const view = render(withAppShell(<NewWorkoutScreen />, { db }));
  return { db, bench, running, user, ...view };
}

describe("NewWorkoutScreen", () => {
  it("creates Push day with Bench press then Running and returns to the list (criterion 5)", async () => {
    const { db, bench, running, user } = await renderScreen();

    await user.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Push day",
    );
    await user.click(screen.getByRole("button", { name: "Add exercise" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: /^Bench press/ }));
    await user.click(dialog.getByRole("button", { name: /^Running/ }));
    await user.click(dialog.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    const [stored] = await db.workouts.toArray();
    expect(stored.name).toBe("Push day");
    expect(stored.id).toMatch(UUID_PATTERN);
    expect(stored.items).toEqual([
      {
        id: expect.stringMatching(UUID_PATTERN),
        exerciseId: bench.id,
        plannedSets: 3,
      },
      {
        id: expect.stringMatching(UUID_PATTERN),
        exerciseId: running.id,
        plannedSets: 3,
      },
    ]);
    expect(stored.items[0].id).not.toBe(stored.items[1].id);
  });

  it("shows the duplicate message and writes nothing for an existing name (criterion 12)", async () => {
    const { db, bench, user } = await renderScreen();
    await db.workouts.add(storedWorkout("Push day", [bench.id]));
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "PUSH DAY",
    );
    await user.click(screen.getByRole("button", { name: "Add exercise" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /^Bench press/,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "A workout with this name already exists.",
    );
    expect(await db.workouts.count()).toBe(1);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("turns a picked exercise deleted meanwhile into Missing exercise and refuses Save", async () => {
    const { db, bench, user } = await renderScreen();
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Legs",
    );
    await user.click(screen.getByRole("button", { name: "Add exercise" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /^Bench press/,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Done" }));
    await db.exercises.delete(bench.id);
    // The live list has seen the delete before Save, so the form refuses it
    // itself. The transaction-only path is covered by the raw-write test below.
    expect(await screen.findByText("1. Missing exercise")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Remove the missing exercises before saving.",
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Remove Missing exercise" }),
    );
    expect(await db.workouts.count()).toBe(0);
  });

  describe("a change made in another window that this one has not seen yet", () => {
    // Raw IndexedDB writes bypass Dexie's change tracking, so this window's
    // live queries stay stale, as they do until the other window's change
    // notification arrives. Only the write transaction can catch these.

    it("refuses a picked exercise deleted elsewhere, focuses its Remove and writes nothing", async () => {
      const { db, bench, user } = await renderScreen();
      await fillAndPick(user, "Legs", ["Bench press"]);
      await deleteRawRecord(DATABASE_NAME, "exercises", bench.id);

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Remove the missing exercises before saving.",
      );
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Remove Bench press" }),
      );
      expect(await db.workouts.count()).toBe(0);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("refuses a name created elsewhere at the same time and writes nothing", async () => {
      const { db, bench, user } = await renderScreen();
      await fillAndPick(user, "push DAY", ["Bench press"]);
      const other = storedWorkout("Push day", [bench.id]);
      await putRawRecord(DATABASE_NAME, "workouts", { ...other });

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "A workout with this name already exists.",
      );
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Name" }),
      );
      expect(await db.workouts.toArray()).toEqual([other]);
      expect(routerPush).not.toHaveBeenCalled();
    });
  });

  it("lists an exercise created while the picker is open", async () => {
    const { db, user } = await renderScreen();
    await user.click(
      await screen.findByRole("button", { name: "Add exercise" }),
    );

    await db.exercises.add(loadExercise("Deadlift"));

    expect(
      await within(screen.getByRole("dialog")).findByRole("button", {
        name: /^Deadlift/,
      }),
    ).toBeTruthy();
  });

  it("creates only one workout for a double tap on Save", async () => {
    const { db, user } = await renderScreen();
    await fillAndPick(user, "Legs", ["Bench press"]);

    await user.dblClick(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(1));
    expect(await db.workouts.count()).toBe(1);
  });

  it("keeps the name and rows and offers a retry when the write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user } = await renderScreen();
    await fillAndPick(user, "Legs", ["Bench press", "Running"]);
    db.close();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the workout. Try again.",
    );
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value,
    ).toBe("Legs");
    expect(
      screen.getByRole("textbox", { name: "Sets for Running" }),
    ).toBeTruthy();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("explains an empty library and links to exercises, with no form (criterion 11)", async () => {
    await renderScreen(false);

    expect(
      await screen.findByText(
        "You need at least one exercise to build a workout.",
      ),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Go to exercises" })
        .getAttribute("href"),
    ).toBe("/exercises");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("renders nothing before the database is open", () => {
    const { container } = render(withAppShell(<NewWorkoutScreen />));

    expect(container.textContent).toBe("");
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container } = await renderScreen();
    await screen.findByRole("textbox", { name: "Name" });

    expect(await axe(container)).toHaveNoViolations();
  });
});
