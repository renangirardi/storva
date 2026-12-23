import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import WorkoutList from "./WorkoutList";

const databases = testDatabaseFactory("storva-unreadable-workout-item-test");
const DELETE = "Delete workout that can't be read";

beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => {}));

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

/** `Legs`, valid, and `Push day` without `items`. */
async function renderList({ archived = false, legs = true } = {}) {
  const db = databases.open();
  const squat = loadExercise("Squat");
  await db.exercises.add(squat);
  if (legs) {
    const record = workoutRecord(fixtureId(), "Legs", [squat.id]) as object;
    await db.workouts.add({
      ...record,
      ...(archived && { archivedAt: "garbage" }),
    } as never);
  }
  const id = fixtureId();
  await db.workouts.add({ id, name: "Push day" } as never);
  const view = render(withAppShell(<WorkoutList />, { db }));
  await screen.findByRole("heading", { name: "Unreadable workouts" });
  return { db, id, squat, user: userEvent.setup(), ...view };
}

const button = () => screen.getByRole("button", { name: DELETE });
const focused = () => document.activeElement?.textContent;

type Setup = Awaited<ReturnType<typeof renderList>>;

async function openDialog({ user }: Setup) {
  await user.click(button());
  return screen.findByRole("dialog");
}

const confirmIn = (dialog: HTMLElement) =>
  within(dialog).getByRole("button", { name: "Delete" });

describe("unreadable workout on /workouts", () => {
  it.each([
    ["the first workout's link", {}, "Legs"],
    [
      "the archived text",
      { archived: true },
      "All your workouts are archived.",
    ],
    ["the empty text", { legs: false }, "No workouts yet."],
  ])("moves focus to %s after the last delete", async (_l, options, text) => {
    const setup = await renderList(options);

    await setup.user.click(confirmIn(await openDialog(setup)));

    await waitFor(() => expect(focused()).toContain(text));
    expect(await setup.db.workouts.get(setup.id)).toBeUndefined();
  });

  it("moves focus to the heading while another item is left", async () => {
    const setup = await renderList();
    await setup.db.workouts.add({ id: fixtureId() } as never);
    const first = await screen.findByRole("button", {
      name: `${DELETE}, 1 of 2`,
    });

    await setup.user.click(first);
    await setup.user.click(confirmIn(await screen.findByRole("dialog")));

    await waitFor(() => expect(focused()).toBe("Unreadable workouts"));
  });

  it("returns focus to the button on Cancel", async () => {
    const setup = await renderList();
    const dialog = await openDialog(setup);

    await setup.user.click(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );

    expect(document.activeElement).toBe(button());
  });

  it.each([
    ["removed", (s: Setup) => s.db.workouts.delete(s.id)],
    [
      "repaired",
      (s: Setup) =>
        s.db.workouts.put(workoutRecord(s.id, "Push day", [s.squat.id])),
    ],
  ])(
    "keeps focus on screen when it is %s under the dialog",
    async (_l, act) => {
      const setup = await renderList();
      await openDialog(setup);

      await act(setup);

      await waitFor(() => expect(focused()).toContain("Legs"));
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it("shows the in-progress message and opens no dialog", async () => {
    const setup = await renderList();
    await setup.db.workoutSessions.add({
      id: "s",
      status: "in-progress",
      workoutId: setup.id,
    } as never);

    await setup.user.click(button());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "This workout is in progress.",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect((await axe(setup.container)).violations).toEqual([]);
  });

  it("keeps the record and says so when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const setup = await renderList();
    const dialog = await openDialog(setup);
    vi.spyOn(setup.db.workouts, "delete").mockRejectedValue(new Error("no"));

    await setup.user.click(confirmIn(dialog));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the workout. Try again.",
    );
    expect(await setup.db.workouts.get(setup.id)).toBeDefined();
  });
});
