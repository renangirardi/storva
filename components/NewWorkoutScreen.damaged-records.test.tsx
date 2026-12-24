import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  renderWorkoutEditScreen,
  workoutNameField,
} from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import NewWorkoutScreen from "./NewWorkoutScreen";
import WorkoutList from "./WorkoutList";
import {
  noItems,
  seedPlan,
  writeElsewhere,
  writeUnseen,
} from "@/testing/unreadableWorkoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-editing, criterion 5: saving beside a damaged
// workout.
const databases = testDatabaseFactory("storva-save-beside-damaged-test");
const TAKEN = "A workout with this name already exists.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

type Plan = Awaited<ReturnType<typeof seedPlan>>;

async function seed(change: (plan: Plan) => object) {
  const db = databases.open();
  const plan = await seedPlan(db);
  const record = change(plan);
  await writeElsewhere(db, record);
  return { db, record, ...plan };
}

async function create(db: ReturnType<typeof databases.open>, name: string) {
  const user = userEvent.setup();
  const view = render(withAppShell(<NewWorkoutScreen />, { db }));
  await user.type(await screen.findByRole("textbox", { name: "Name" }), name);
  await user.click(screen.getByRole("button", { name: "Add exercise" }));
  await user.click(await screen.findByRole("button", { name: /Squat/ }));
  await user.click(screen.getByRole("button", { name: "Done" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  return view;
}

async function rename(
  db: ReturnType<typeof databases.open>,
  id: string,
  name: string,
) {
  const view = renderWorkoutEditScreen(db, `id=${id}`);
  await screen.findByRole("textbox", { name: "Name" });
  await view.user.clear(workoutNameField());
  await view.user.type(workoutNameField(), name);
  await view.user.click(screen.getByRole("button", { name: "Save" }));
}

const left = () =>
  waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));

describe("a workout whose name is not text", () => {
  const unnamed = ({ pushDay }: Plan) => ({ ...pushDay, name: {} });

  it("does not stop Pull day from being created", async () => {
    const { db, pushDay, record } = await seed(unnamed);

    await create(db, "Pull day");

    await left();
    expect(await db.workouts.count()).toBe(3);
    expect(await db.workouts.get(pushDay.id)).toEqual(record);
  });

  it("does not stop Legs from being renamed to Leg day", async () => {
    const { db, pushDay, legs, record } = await seed(unnamed);

    await rename(db, legs.id, "Leg day");

    await left();
    expect((await db.workouts.get(legs.id))?.name).toBe("Leg day");
    expect(await db.workouts.get(pushDay.id)).toEqual(record);
  });
});

describe("the name of a damaged workout", () => {
  const damaged = ({ pushDay }: Plan) => noItems(pushDay);

  it("can be used by a new workout, listed beside the unreadable one", async () => {
    const { db, pushDay, record } = await seed(damaged);

    const view = await create(db, "Push day");
    await left();
    view.unmount();
    render(withAppShell(<WorkoutList />, { db }));

    await screen.findByText("Unreadable workouts");
    expect(screen.getByRole("link", { name: /^Push day/ })).toBeTruthy();
    expect(screen.getAllByText(/^Push day$/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("button", { name: "Delete workout that can't be read" }),
    ).toBeTruthy();
    expect(await db.workouts.get(pushDay.id)).toEqual(record);
  });

  it("can be taken by renaming Legs", async () => {
    const { db, pushDay, legs, record } = await seed(damaged);

    await rename(db, legs.id, "Push day");

    await left();
    expect((await db.workouts.get(legs.id))?.name).toBe("Push day");
    expect(await db.workouts.get(pushDay.id)).toEqual(record);
  });
});

describe("the name of a readable workout", () => {
  it.each([
    ["active", {}],
    ["archived", { archivedAt: "2026-02-01T00:00:00.000Z" }],
  ])(
    "is still refused beside the damaged one when it is %s",
    async (_state, change) => {
      const { db, pushDay } = await seed(({ pushDay }) => noItems(pushDay));
      await db.workouts.add({
        ...pushDay,
        ...change,
        id: "00000000-0000-4000-8000-00000000aaaa",
      });

      await create(db, "PUSH DAY");

      await screen.findByText(TAKEN);
      expect(await db.workouts.count()).toBe(3);
      expect(routerPush).not.toHaveBeenCalled();
    },
  );
});

describe("a name whose damage has not reached this window", () => {
  it("is refused by the form until the list catches up", async () => {
    const db = databases.open();
    const { pushDay, legs } = await seedPlan(db);
    const view = renderWorkoutEditScreen(db, `id=${legs.id}`);
    await screen.findByRole("textbox", { name: "Name" });
    await writeUnseen(db, noItems(pushDay));
    await view.user.clear(workoutNameField());
    await view.user.type(workoutNameField(), "Push day");

    await view.user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(TAKEN);
    expect(routerPush).not.toHaveBeenCalled();
    await writeElsewhere(db, noItems(pushDay));
    // Long enough for the form's live list to drop the damaged record.
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    await view.user.click(screen.getByRole("button", { name: "Save" }));

    await left();
  });
});

describe("a database failure during the name check", () => {
  it("says the save failed, not that a record is damaged", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    await seedPlan(db);
    const user = userEvent.setup();
    render(withAppShell(<NewWorkoutScreen />, { db }));
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Pull day",
    );
    await user.click(screen.getByRole("button", { name: "Add exercise" }));
    await user.click(await screen.findByRole("button", { name: /Squat/ }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementation(() => {
      throw new DOMException("Injected failure", "UnknownError");
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the workout. Try again.",
    );
    expect(routerPush).not.toHaveBeenCalled();
  });
});
