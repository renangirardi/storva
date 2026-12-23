import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { missingBadgeStyle } from "@/styles/controls";
import { withAppShell } from "@/testing/appShellContext";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { seedUnreadablePushDay } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

// Feature: unreadable-exercise-in-workouts, criterion 1.
const databases = testDatabaseFactory("storva-workout-list-labels-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

const badgesOf = (link: HTMLElement) =>
  Array.from(link.querySelectorAll<HTMLElement>(":scope > span")[2].children);
const texts = (link: HTMLElement) => badgesOf(link).map((b) => b.textContent);
const dashed = (badge: Element) =>
  (badge as HTMLElement).style.borderStyle === "dashed";

async function rowLink(name: string) {
  return screen.findByRole("link", { name });
}

const PUSH_DAY = "Push day 2 exercises · Unreadable exercise, Squat";

describe("unreadable exercises on /workouts (criterion 1)", () => {
  it.each([
    ["active", {}],
    ["archived", { archivedAt: "2026-02-01T00:00:00.000Z" }],
  ])(
    "shows the label, dashed and muted, in the %s Push day",
    async (_state, change) => {
      const db = databases.open();
      const { pushDay } = await seedUnreadablePushDay(db);
      await db.workouts.put({ ...pushDay, ...change });

      const { container } = render(withAppShell(<WorkoutList />, { db }));

      const link = await rowLink(PUSH_DAY);
      const [unreadable, squat] = badgesOf(link) as HTMLElement[];
      expect(within(link).getByText("2 exercises")).toBeTruthy();
      expect(texts(link)).toEqual(["Unreadable exercise", "Squat"]);
      expect(missingBadgeStyle.borderStyle ?? missingBadgeStyle.border).toMatch(
        /dashed/,
      );
      expect(dashed(unreadable)).toBe(true);
      expect(dashed(squat)).toBe(false);
      expect(unreadable.style.color).not.toBe(squat.style.color);
      expect(container.textContent).not.toContain("Bench press");
    },
  );

  it("keeps deleted, unreadable and readable apart, in workout order", async () => {
    const db = databases.open();
    const { bench, squat } = await seedUnreadablePushDay(db);
    await db.workouts.clear();
    await db.workouts.add(
      storedWorkout("Legs", [fixtureId(), bench.id, squat.id]),
    );

    render(withAppShell(<WorkoutList />, { db }));

    const link = await rowLink(
      "Legs 3 exercises · Missing exercise, Unreadable exercise, Squat",
    );
    expect(texts(link)).toEqual([
      "Missing exercise",
      "Unreadable exercise",
      "Squat",
    ]);
  });

  it('shows a solid Bench press badge when only muscleGroupIds is "Peito"', async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await addRawExercises(db, { ...bench, muscleGroupIds: "Peito" });
    await db.workouts.add(storedWorkout("Push day", [bench.id]));

    render(withAppShell(<WorkoutList />, { db }));

    const link = await rowLink("Push day 1 exercise · Bench press");
    expect(texts(link)).toEqual(["Bench press"]);
    expect(dashed(badgesOf(link)[0])).toBe(false);
  });

  it("treats exercises really named like the labels as ordinary ones", async () => {
    const db = databases.open();
    const unreadable = loadExercise("Unreadable exercise");
    const missing = loadExercise("Missing exercise");
    await db.exercises.bulkAdd([unreadable, missing]);
    await db.workouts.add(storedWorkout("Odd", [unreadable.id, missing.id]));

    render(withAppShell(<WorkoutList />, { db }));

    const link = await rowLink(
      "Odd 2 exercises · Unreadable exercise, Missing exercise",
    );
    expect(badgesOf(link).map(dashed)).toEqual([false, false]);
  });

  it("names the badge again once the record is repaired", async () => {
    const db = databases.open();
    const { bench } = await seedUnreadablePushDay(db);
    render(withAppShell(<WorkoutList />, { db }));
    await rowLink(PUSH_DAY);

    await db.exercises.put(bench);

    const link = await rowLink("Push day 2 exercises · Bench press, Squat");
    expect(texts(link)).toEqual(["Bench press", "Squat"]);
  });

  it("turns the badge unreadable when the record is damaged while open", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    await db.workouts.add(storedWorkout("Push day", [bench.id]));
    render(withAppShell(<WorkoutList />, { db }));
    await rowLink("Push day 1 exercise · Bench press");

    await db.table("exercises").put(withNullMeasurement(bench));

    await waitFor(() =>
      expect(screen.getByRole("link").getAttribute("aria-label")).toBe(
        "Push day 1 exercise · Unreadable exercise",
      ),
    );
  });

  it("has no axe violations with an unreadable exercise", async () => {
    const db = databases.open();
    await seedUnreadablePushDay(db);
    const { container } = render(withAppShell(<WorkoutList />, { db }));
    await rowLink(PUSH_DAY);

    expect(await axe(container)).toHaveNoViolations();
  });
});
