import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import {
  DELETE_UNREADABLE_WORKOUT,
  UNREADABLE_WORKOUT_EXPLANATION,
  renderWorkoutEditScreen,
  unreadableWorkoutState,
} from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  noItems,
  seedPlan,
  withoutItems,
  writeElsewhere,
} from "@/testing/unreadableWorkoutFixtures";
import { workoutSessionRecord } from "@/testing/workoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-editing, criterion 1: the unreadable state.
const DATABASE_NAME = "storva-edit-unreadable-workout-state-test";
const databases = testDatabaseFactory(DATABASE_NAME);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

type Plan = Awaited<ReturnType<typeof seedPlan>>;

async function open(
  damage: (pushDay: Plan["pushDay"]) => object = noItems,
  query?: string,
) {
  const db = databases.open();
  const plan = await seedPlan(db);
  await writeElsewhere(db, damage(plan.pushDay));
  const view = renderWorkoutEditScreen(db, query ?? `id=${plan.pushDay.id}`);
  return { db, ...plan, ...view };
}

const paragraphs = (container: Element) =>
  Array.from(container.querySelectorAll("p"), (p) => p.textContent);

const deleteButton = () =>
  screen.getByRole("button", { name: DELETE_UNREADABLE_WORKOUT });

function expectNoForm() {
  expect(screen.queryByRole("textbox")).toBeNull();
  for (const name of ["Save", "Archive workout", "Unarchive workout"]) {
    expect(screen.queryByRole("button", { name })).toBeNull();
  }
  expect(screen.queryByRole("status")).toBeNull();
}

describe("the edit screen of an unreadable workout (criterion 1)", () => {
  it("shows the label, name, explanation and one delete button, with no form", async () => {
    const { container } = await open();

    await unreadableWorkoutState();

    expect(paragraphs(container).slice(0, 3)).toEqual([
      "Unreadable workout",
      "Push day",
      UNREADABLE_WORKOUT_EXPLANATION,
    ]);
    expect(screen.getAllByRole("button")).toEqual([deleteButton()]);
    expect(deleteButton().textContent).toBe("Delete workout");
    expect(deleteButton().querySelector("svg")).not.toBeNull();
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(screen.getByRole("heading", { name: "Edit workout" })).toBeTruthy();
    expectNoForm();
  });

  type Damage = (pushDay: Plan["pushDay"]) => object;
  it.each<[string, Damage]>([
    ["a createdAt of yesterday", (w) => ({ ...w, createdAt: "yesterday" })],
    [
      "plannedSets 0 in the first item",
      (w) => ({
        ...w,
        items: [{ ...w.items[0], plannedSets: 0 }, w.items[1]],
      }),
    ],
    ["items that are not a list", (w) => ({ ...w, items: "none" })],
    ["an empty list of items", (w) => ({ ...w, items: [] })],
  ])("shows the same state for %s", async (_damage, damage) => {
    const { container } = await open(damage);

    await unreadableWorkoutState();

    expect(paragraphs(container).slice(0, 2)).toEqual([
      "Unreadable workout",
      "Push day",
    ]);
    expectNoForm();
  });

  it("shows no name when the stored name is not text", async () => {
    const { container } = await open((w) => ({ ...w, name: {} }));

    await unreadableWorkoutState();

    expect(paragraphs(container).slice(0, 2)).toEqual([
      "Unreadable workout",
      UNREADABLE_WORKOUT_EXPLANATION,
    ]);
  });

  it("shows a name with markup as plain text", async () => {
    const { container } = await open((w) => ({
      ...noItems(w),
      name: "<b>Push</b>",
    }));

    await unreadableWorkoutState();

    expect(screen.getByText("<b>Push</b>")).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
  });

  it("shows no note about the session in progress", async () => {
    const db = databases.open();
    const { pushDay } = await seedPlan(db);
    await db.workoutSessions.add(
      workoutSessionRecord("s", "in-progress", pushDay.id),
    );
    await writeElsewhere(db, noItems(pushDay));

    renderWorkoutEditScreen(db, `id=${pushDay.id}`);
    await unreadableWorkoutState();
    // Long enough for the in-progress query to have answered.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText(/in progress/i)).toBeNull();
  });

  it("moves no focus when it opens", async () => {
    await open();

    await unreadableWorkoutState();

    expect(document.activeElement).toBe(document.body);
  });

  it("opens the form, with Unarchive workout, when only archivedAt is damaged", async () => {
    await open((w) => ({ ...w, archivedAt: "garbage" }));

    await screen.findByRole("textbox", { name: "Name" });

    expect(
      screen.getByRole("button", { name: "Unarchive workout" }),
    ).toBeTruthy();
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });
});

describe("the unreadable state and the other reads (criterion 1)", () => {
  it("shows when the exercises fail to load", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    const { pushDay } = await seedPlan(db);
    await writeElsewhere(db, noItems(pushDay));
    const store = spyOnStore("exercises", "getAll", () => true);

    renderWorkoutEditScreen(db, `id=${pushDay.id}`);
    await unreadableWorkoutState();
    // The screen has seen the failure once the live query has logged it.
    await waitFor(() => expect(logged).toHaveBeenCalled());
    await act(async () => {});

    expect(store.failures).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(deleteButton()).toBeTruthy();
  });

  it("does not wait for the exercises", async () => {
    const db = databases.open();
    const { pushDay } = await seedPlan(db);
    await writeElsewhere(db, noItems(pushDay));
    await holdStore(DATABASE_NAME, "exercises");

    renderWorkoutEditScreen(db, `id=${pushDay.id}`);

    expect(await unreadableWorkoutState()).toBeTruthy();
  });

  it("says the workout could not load on a database error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    const { pushDay } = await seedPlan(db);
    await writeElsewhere(db, noItems(pushDay));
    spyOnStore("workouts", "get", () => true);

    renderWorkoutEditScreen(db, `id=${pushDay.id}`);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load this workout. Reload storva to try again.",
    );
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });
});

describe("an id that another key type holds (criterion 1)", () => {
  it("shows the record stored under the text key 5, not the number 5", async () => {
    const db = databases.open();
    await db.table("workouts").add(withoutItems("Number", 5));
    await db.table("workouts").add(withoutItems("Text", "5"));

    renderWorkoutEditScreen(db, "id=5");
    await unreadableWorkoutState();

    expect(screen.getByText("Text")).toBeTruthy();
    expect(screen.queryByText("Number")).toBeNull();
  });

  it("says Workout not found. when only the number key 5 is stored", async () => {
    const db = databases.open();
    await db.table("workouts").add(withoutItems("Number", 5));

    renderWorkoutEditScreen(db, "id=5");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Workout not found.",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(await db.workouts.count()).toBe(1);
  });

  it("uses the first id when it is repeated", async () => {
    const db = databases.open();
    const { pushDay, legs } = await seedPlan(db);
    await writeElsewhere(db, noItems(pushDay));

    renderWorkoutEditScreen(db, `id=${pushDay.id}&id=${legs.id}`);

    expect(await unreadableWorkoutState()).toBeTruthy();
  });
});

describe("accessibility and styles of the unreadable state (criterion 6)", () => {
  async function openState(name = "Push day", inProgress = false) {
    const view = await open((w) => ({ ...noItems(w), name }));
    if (inProgress) {
      await view.db.workoutSessions.add(
        workoutSessionRecord("s", "in-progress", view.pushDay.id),
      );
    }
    await unreadableWorkoutState();
    return view;
  }

  it("has no detectable violations", async () => {
    const { container } = await openState();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable violations with the dialog open", async () => {
    const { container, user } = await openState();
    await user.click(deleteButton());
    await screen.findByRole("dialog");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable violations with the blocked message", async () => {
    const { container, user } = await openState("Push day", true);
    await user.click(deleteButton());
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has a delete button and dialog buttons at least the touch target tall", async () => {
    const { user } = await openState();
    const height = `${sizing.touchTarget}px`;
    expect(deleteButton().style.minHeight).toBe(height);

    await user.click(deleteButton());
    await screen.findByRole("dialog");

    for (const name of ["Delete", "Cancel"]) {
      expect(screen.getByRole("button", { name }).style.minHeight).toBe(height);
    }
  });

  it("wraps a long name", async () => {
    const name = "x".repeat(60);
    await openState(name);

    // `overflow-wrap` is inherited, so any ancestor of the name may set it.
    expect(
      screen.getByText(name).closest('[style*="overflow-wrap: anywhere"]'),
    ).not.toBeNull();
  });
});
