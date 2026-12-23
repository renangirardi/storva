import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { findButton, headings, renderHome } from "@/testing/homeScreen";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-start, criterion 2 (scope item 2's table).
const databases = testDatabaseFactory("storva-home-empty-states-test");
const ARCHIVED_AT = "2026-02-01T00:00:00.000Z";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

interface Stored {
  active?: boolean;
  archived?: boolean;
  unreadable?: boolean;
}

async function seeded({ active, archived, unreadable }: Stored) {
  const db = databases.open();
  const squat = loadExercise("Squat");
  await db.exercises.add(squat);
  if (active) {
    await db.workouts.add(storedWorkout("Legs", [squat.id]));
  }
  if (archived) {
    await db.workouts.add({
      ...storedWorkout("Arms", [squat.id]),
      archivedAt: ARCHIVED_AT,
    });
  }
  if (unreadable) {
    await db.workouts.add(withoutItems("Push day"));
  }
  return db;
}

/** The empty state's text and its one link, once both reads have answered. */
async function emptyState(text: string, unreadable: boolean) {
  await screen.findByText(text);
  if (unreadable) {
    await screen.findByRole("region", { name: "Unreadable workouts" });
  }
  const start = screen.getByRole("region", { name: "Start a workout" });
  expect(within(start).queryByRole("listitem")).toBeNull();
  const link = within(start).getByRole("link");
  return [link.textContent, link.getAttribute("href")];
}

describe("Home's empty states (criterion 2)", () => {
  it.each([
    ["no workout", {}, "No workouts yet.", "New workout", "/workouts/new"],
    [
      "only an unreadable one",
      { unreadable: true },
      "No other workouts.",
      "New workout",
      "/workouts/new",
    ],
    [
      "only an archived one",
      { archived: true },
      "All your workouts are archived.",
      "Workouts",
      "/workouts",
    ],
    [
      "archived and unreadable ones",
      { archived: true, unreadable: true },
      "All your other workouts are archived.",
      "Workouts",
      "/workouts",
    ],
  ] as const)(
    "with %s shows the text and the link",
    async (_case, stored: Stored, text, link, href) => {
      renderHome(await seeded(stored));

      expect(await emptyState(text, !!stored.unreadable)).toEqual([link, href]);
    },
  );

  it("lists only the active workout, with no link, when there are others", async () => {
    renderHome(
      await seeded({ active: true, archived: true, unreadable: true }),
    );
    await findButton("Start, Legs");
    await screen.findByRole("region", { name: "Unreadable workouts" });

    const start = screen.getByRole("region", { name: "Start a workout" });

    expect(within(start).getAllByRole("listitem")).toHaveLength(1);
    expect(within(start).queryByRole("link")).toBeNull();
    expect(within(start).queryByText(/workouts/)).toBeNull();
  });

  it("does not count an unreadable workout with a valid archivedAt as archived", async () => {
    const db = databases.open();
    await db.workouts.add({
      ...(withoutItems("Push day") as object),
      archivedAt: ARCHIVED_AT,
    } as never);
    renderHome(db);

    expect(await emptyState("No other workouts.", true)).toEqual([
      "New workout",
      "/workouts/new",
    ]);
  });

  it("counts a workout damaged only in archivedAt as archived, with no section", async () => {
    const db = databases.open();
    await db.workouts.add({
      ...storedWorkout("Push day", [loadExercise("Squat").id]),
      archivedAt: "garbage",
    });
    renderHome(db);

    expect(await emptyState("All your workouts are archived.", false)).toEqual([
      "Workouts",
      "/workouts",
    ]);
    expect(headings()).toEqual(["Start a workout"]);
  });
});
