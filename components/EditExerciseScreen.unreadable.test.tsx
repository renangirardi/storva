import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import {
  DELETE_UNREADABLE,
  renderEditScreen,
  unreadableState,
} from "@/testing/editExerciseHarness";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, criterion 1: the unreadable state.
const DATABASE_NAME = "storva-edit-unreadable-state-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const EXPLANATION =
  "storva can't read this exercise, so it can't be edited. Nothing has been deleted.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function open(query: string, ...records: object[]) {
  const db = databases.open();
  await addRawExercises(db, ...records);
  return { db, ...renderEditScreen(db, query) };
}

const bench = () => loadExercise("Bench press");

function paragraphs(container: Element): (string | null)[] {
  return Array.from(container.querySelectorAll("p"), (p) => p.textContent);
}

function expectNoForm() {
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
}

describe("the edit screen of an unreadable exercise", () => {
  it("shows the label, name, explanation and one delete button, with no form", async () => {
    const exercise = bench();
    const { container } = await open(
      `id=${exercise.id}`,
      withNullMeasurement(exercise),
    );

    await unreadableState();

    expect(paragraphs(container).slice(0, 3)).toEqual([
      "Unreadable exercise",
      "Bench press",
      EXPLANATION,
    ]);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toEqual([
      screen.getByRole("button", { name: DELETE_UNREADABLE }),
    ]);
    expect(buttons[0].textContent).toBe("Delete exercise");
    expect(screen.queryByRole("listitem")).toBeNull();
    expectNoForm();
  });

  it.each([
    ["a rest of -5", { defaultRestSec: -5 }],
    ["a createdAt of yesterday", { createdAt: "yesterday" }],
  ])("shows the same state for %s", async (_damage, damage) => {
    const exercise = bench();
    const { container } = await open(`id=${exercise.id}`, {
      ...exercise,
      ...damage,
    });

    await unreadableState();

    expect(paragraphs(container).slice(0, 2)).toEqual([
      "Unreadable exercise",
      "Bench press",
    ]);
    expectNoForm();
  });

  it("shows no name when the stored name is not text", async () => {
    const exercise = bench();
    const { container } = await open(`id=${exercise.id}`, {
      ...exercise,
      name: {},
    });

    await unreadableState();

    expect(paragraphs(container).slice(0, 2)).toEqual([
      "Unreadable exercise",
      EXPLANATION,
    ]);
  });

  it("shows a name with markup as plain text", async () => {
    const exercise = loadExercise("<b>Squat</b>");
    const { container } = await open(
      `id=${exercise.id}`,
      withNullMeasurement(exercise),
    );

    await unreadableState();

    expect(screen.getByText("<b>Squat</b>")).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
  });

  it("uses the first id when it is repeated", async () => {
    const exercise = bench();
    await open(
      `id=${exercise.id}&id=no-such-id`,
      withNullMeasurement(exercise),
    );

    expect(await unreadableState()).toBeTruthy();
  });

  it("moves no focus when it opens", async () => {
    const exercise = bench();
    await open(`id=${exercise.id}`, withNullMeasurement(exercise));

    await unreadableState();

    expect(document.activeElement).toBe(document.body);
  });
});

describe("the unreadable state and the muscle groups", () => {
  it("shows when the muscle groups fail to load", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const exercise = bench();
    const db = databases.open();
    const record = withNullMeasurement(exercise);
    await addRawExercises(db, record);
    const store = spyOnStore("muscle_groups", "getAll", () => true);

    renderEditScreen(db, `id=${exercise.id}`);
    await unreadableState();
    // The screen has seen the failure once the live query has logged it.
    await waitFor(() => expect(logged).toHaveBeenCalled());
    await act(async () => {});

    expect(store.failures).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("button", { name: DELETE_UNREADABLE }),
    ).toBeTruthy();
    vi.restoreAllMocks();
    expect(await db.exercises.toArray()).toEqual([record]);
  });

  it("does not wait for the muscle groups", async () => {
    const exercise = bench();
    const db = databases.open();
    await addRawExercises(db, withNullMeasurement(exercise));
    await holdStore(DATABASE_NAME, "muscle_groups");

    renderEditScreen(db, `id=${exercise.id}`);

    expect(await unreadableState()).toBeTruthy();
  });
});

describe("an id that another key type holds", () => {
  const damaged = (id: unknown, name: string) => ({
    ...loadExercise(name),
    id,
    measurement: null,
  });

  it("shows the record stored under the text key 5, not the number 5", async () => {
    await open("id=5", damaged(5, "Number"), damaged("5", "Text"));

    await unreadableState();

    expect(screen.getByText("Text")).toBeTruthy();
    expect(screen.queryByText("Number")).toBeNull();
  });

  it("says Exercise not found. when only the number key 5 is stored", async () => {
    const { db } = await open("id=5", damaged(5, "Number"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Exercise not found.",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(await db.exercises.count()).toBe(1);
  });
});

describe("the unreadable state's accessibility and styles", () => {
  async function openBench(name = "Bench press", usedBy?: string) {
    const exercise = loadExercise(name);
    const view = await open(`id=${exercise.id}`, withNullMeasurement(exercise));
    if (usedBy) {
      await view.db.workouts.add(
        workoutRecord(fixtureId(), usedBy, [exercise.id]),
      );
    }
    await unreadableState();
    const button = screen.getByRole("button", { name: DELETE_UNREADABLE });
    return { ...view, button };
  }

  it("has no detectable violations", async () => {
    const { container } = await openBench();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable violations with the dialog open", async () => {
    const { container, user, button } = await openBench();
    await user.click(button);
    await screen.findByRole("dialog");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable violations with the blocked messages", async () => {
    const { container, user, button } = await openBench(
      "Bench press",
      "Push day",
    );
    await user.click(button);
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has a delete button and dialog buttons at least the touch target tall", async () => {
    const { user, button } = await openBench();
    const height = `${sizing.touchTarget}px`;
    expect(button.style.minHeight).toBe(height);

    await user.click(button);
    await screen.findByRole("dialog");

    for (const name of ["Delete", "Cancel"]) {
      expect(screen.getByRole("button", { name }).style.minHeight).toBe(height);
    }
  });

  it("wraps a long name", async () => {
    const name = "x".repeat(60);
    await openBench(name);

    // `overflow-wrap` is inherited, so any ancestor of the name may set it.
    expect(
      screen.getByText(name).closest('[style*="overflow-wrap: anywhere"]'),
    ).not.toBeNull();
  });
});
