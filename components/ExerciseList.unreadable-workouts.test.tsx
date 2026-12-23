import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { sessionOf } from "@/testing/sessionFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import ExerciseList from "./ExerciseList";

// Feature: unreadable-workout-list, criterion 5 on /exercises, where only an
// unreadable exercise has a delete button.
const databases = testDatabaseFactory("storva-exercise-list-workouts-test");
const used = (names: string) =>
  `This exercise is used by these workouts: ${names}. Remove it from them first.`;
const IN_WORKOUTS =
  "Unreadable workouts can't be edited. Delete them in Workouts instead.";
const LABEL = 'It shows there as "Unreadable exercise".';
const SESSION =
  "This exercise is part of the workout in progress. Finish or discard that workout first.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function tryDelete({ arms = true, session = false } = {}) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const record = withNullMeasurement(bench);
  await addRawExercises(db, record);
  const zeroSets = (name: unknown) =>
    ({
      ...storedWorkout("x", [bench.id], { plannedSets: [0] }),
      name,
    }) as never;
  const armsRecord = storedWorkout("Arms", [bench.id]);
  await db.workouts.bulkAdd([zeroSets({}), zeroSets("Push day")]);
  // Its `items` can't be read, so it can't be known to use the exercise.
  await db.workouts.add(withoutItems("Chest"));
  if (arms) {
    await db.workouts.add(armsRecord);
  }
  if (session) {
    await db.workoutSessions.add(sessionOf(armsRecord, [bench]));
  }
  const user = userEvent.setup();
  const view = render(withAppShell(<ExerciseList />, { db }));
  await user.click(
    await screen.findByRole("button", {
      name: "Delete exercise that can't be read",
    }),
  );
  const alert = await screen.findByRole("alert");
  await act(async () => {});
  const lines = Array.from(alert.querySelectorAll("p"), (p) => p.textContent);
  return { db, record, lines, ...view };
}

describe("a blocked delete on /exercises", () => {
  it.each([
    [
      "with a readable workout",
      {},
      [
        used("Arms, Push day (unreadable), Unreadable workout"),
        LABEL,
        IN_WORKOUTS,
      ],
    ],
    [
      "with only unreadable workouts",
      { arms: false },
      [used("Push day (unreadable), Unreadable workout"), IN_WORKOUTS],
    ],
    [
      "with a session too",
      { session: true },
      [
        used("Arms, Push day (unreadable), Unreadable workout"),
        LABEL,
        IN_WORKOUTS,
        SESSION,
      ],
    ],
  ])("orders the lines %s", async (_label, options, expected) => {
    const { db, record, lines } = await tryDelete(options);

    expect(lines).toEqual(expected);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.exercises.toArray()).toEqual([record]);
  });

  it("passes axe with the new lines", async () => {
    const { container } = await tryDelete();

    expect(await axe(container)).toHaveNoViolations();
  });
});
