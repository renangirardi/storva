import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  renderWorkoutEditScreen,
  unreadableWorkoutState,
  workoutNameField,
} from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { deleteRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import { damageExercise } from "@/testing/unreadableExerciseFixtures";
import {
  noItems,
  seedPlan,
  writeElsewhere,
  writeUnseen,
} from "@/testing/unreadableWorkoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-editing, criterion 3 (changed while the form is
// open) and the Brief's edge cases about saving.
const databases = testDatabaseFactory(
  "storva-edit-unreadable-workout-changes-test",
);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function editPushDay() {
  const db = databases.open();
  const plan = await seedPlan(db);
  const view = renderWorkoutEditScreen(db, `id=${plan.pushDay.id}`);
  await screen.findByRole("textbox", { name: "Name" });
  await view.user.clear(workoutNameField());
  await view.user.type(workoutNameField(), "Pull day");
  const stored = () => db.workouts.get(plan.pushDay.id);
  return { db, ...plan, stored, ...view };
}

type View = Awaited<ReturnType<typeof editPushDay>>;

const damageElsewhere = ({ db, pushDay }: View) =>
  writeElsewhere(db, noItems(pushDay));

const save = ({ user }: View) =>
  user.click(screen.getByRole("button", { name: "Save" }));

const homeLink = () => screen.getByRole("link", { name: "Home" });

function expectUnreadableInPlaceOfForm() {
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  expect(screen.queryByText("Workout not found.")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
}

describe("damage that reaches the open form", () => {
  it("replaces it and moves focus from Name to Unreadable workout", async () => {
    const view = await editPushDay();
    expect(document.activeElement).toBe(workoutNameField());

    await damageElsewhere(view);
    const label = await unreadableWorkoutState();

    expectUnreadableInPlaceOfForm();
    await waitFor(() => expect(document.activeElement).toBe(label));
  });

  it("moves focus to it when focus was already on the page body", async () => {
    const view = await editPushDay();
    act(() => workoutNameField().blur());
    expect(document.activeElement).toBe(document.body);

    await damageElsewhere(view);
    const label = await unreadableWorkoutState();

    await waitFor(() => expect(document.activeElement).toBe(label));
  });

  it("leaves focus on the Home link", async () => {
    const view = await editPushDay();
    act(() => homeLink().focus());

    await damageElsewhere(view);
    await unreadableWorkoutState();

    expect(document.activeElement).toBe(homeLink());
  });

  it.each(["Delete workout", "Add exercise"])(
    "takes the form's %s dialog with it and focuses the label",
    async (button) => {
      const view = await editPushDay();
      await view.user.click(screen.getByRole("button", { name: button }));
      await screen.findByRole("dialog");

      await damageElsewhere(view);
      const label = await unreadableWorkoutState();

      expect(screen.queryByRole("dialog")).toBeNull();
      await waitFor(() => expect(document.activeElement).toBe(label));
      expect(routerPush).not.toHaveBeenCalled();
    },
  );

  it("gives way to the stored values, not the typed ones, once repaired", async () => {
    const view = await editPushDay();
    await damageElsewhere(view);
    await unreadableWorkoutState();

    await writeElsewhere(view.db, view.pushDay);

    await screen.findByRole("textbox", { name: "Name" });
    expect(workoutNameField().value).toBe("Push day");
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("says Workout not found. when the workout is deleted elsewhere", async () => {
    const view = await editPushDay();

    await view.db.workouts.delete(view.pushDay.id);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    expect(routerPush).not.toHaveBeenCalled();
  });
});

describe("Save when the damage has not reached this window yet", () => {
  it.each([
    ["no items", { items: undefined }],
    ["a createdAt of yesterday", { createdAt: "yesterday" }],
  ])(
    "writes nothing and shows the unreadable state, focused, for %s",
    async (_damage, damage) => {
      const view = await editPushDay();
      const record = { ...view.pushDay, ...damage };
      await writeUnseen(view.db, record);
      expect(screen.queryByText("Unreadable workout")).toBeNull();
      const store = spyOnStore("workouts", "put");

      await save(view);
      const label = await unreadableWorkoutState();

      await waitFor(() => expect(document.activeElement).toBe(label));
      expectUnreadableInPlaceOfForm();
      expect(store.calls).toBe(0);
      expect(await view.stored()).toEqual(record);
      expect(routerPush).not.toHaveBeenCalled();
    },
  );

  it("shows the unreadable state, not the exercises message, when Squat is unreadable too", async () => {
    const view = await editPushDay();
    await damageExercise(view.db, view.squat.id, { measurement: null });
    await writeUnseen(view.db, noItems(view.pushDay));

    await save(view);
    await unreadableWorkoutState();

    expectUnreadableInPlaceOfForm();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("brings the form back with the name Push day once repaired", async () => {
    const view = await editPushDay();
    await writeUnseen(view.db, noItems(view.pushDay));
    await save(view);
    await unreadableWorkoutState();

    await writeElsewhere(view.db, view.pushDay);

    await screen.findByRole("textbox", { name: "Name" });
    expect(workoutNameField().value).toBe("Push day");
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("follows the database once the live read catches up with a delete", async () => {
    const view = await editPushDay();
    await writeUnseen(view.db, noItems(view.pushDay));
    await save(view);
    await unreadableWorkoutState();

    await view.db.workouts.delete(view.pushDay.id);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("shows the form's own errors first when the form is invalid", async () => {
    const view = await editPushDay();
    await view.user.clear(workoutNameField());
    await writeUnseen(view.db, noItems(view.pushDay));

    await save(view);

    expect(workoutNameField().getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("still deletes from the form's dialog, as the user asked", async () => {
    const view = await editPushDay();
    await view.user.click(
      screen.getByRole("button", { name: "Delete workout" }),
    );
    await screen.findByRole("dialog");
    await writeUnseen(view.db, noItems(view.pushDay));

    await view.user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await view.db.workouts.toArray()).toEqual([view.legs]);
  });
});

describe("after a write that found the workout gone", () => {
  // Deleted without this window hearing of it: only the write can tell.
  async function writeAfterUnseenDelete(button: string) {
    const view = await editPushDay();
    await deleteRawRecord(view.db.name, "workouts", view.pushDay.id);
    expect(screen.queryByText("Workout not found.")).toBeNull();
    await view.user.click(screen.getByRole("button", { name: button }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    return view;
  }

  it.each(["Save", "Archive workout"])(
    "%s says so, then follows the record stored again damaged and repaired",
    async (button) => {
      const view = await writeAfterUnseenDelete(button);

      await damageElsewhere(view);

      expect(await unreadableWorkoutState()).toBeTruthy();
      expect(screen.queryByText("Workout not found.")).toBeNull();

      await writeElsewhere(view.db, view.pushDay);

      await screen.findByRole("textbox", { name: "Name" });
      expect(workoutNameField().value).toBe("Push day");
      expect(screen.queryByText("Workout not found.")).toBeNull();
      expect(routerPush).not.toHaveBeenCalled();
    },
  );

  it("does not carry the message over to another id", async () => {
    const view = await writeAfterUnseenDelete("Save");

    view.goTo(`id=${view.legs.id}`);

    await screen.findByRole("textbox", { name: "Name" });
    expect(workoutNameField().value).toBe("Legs");
    expect(screen.queryByText("Workout not found.")).toBeNull();
  });
});

describe("a database failure during a save", () => {
  it("says the save failed and is not treated as a damaged record", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await editPushDay();
    const store = spyOnStore("workouts", "get", () => true);

    await save(view);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the workout. Try again.",
    );
    expect(store.failures).toBeGreaterThan(0);
    expect(screen.queryByText("Unreadable workout")).toBeNull();
    expect(workoutNameField().value).toBe("Pull day");
  });
});
