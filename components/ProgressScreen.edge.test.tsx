import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  finishedSession,
  PROGRESS_NOW,
  seedWorkedExample,
} from "@/testing/progressFixtures";
import ProgressScreen from "./ProgressScreen";

const databases = testDatabaseFactory("storva-progress-screen-edge-test");

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(PROGRESS_NOW);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("ProgressScreen edge cases (progress-dashboard criteria 4, 5, 6)", () => {
  it("updates rows without a remount and shows the all-at-0 message when the last row goes", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[4]);
    render(withAppShell(<ProgressScreen />, { db }));
    expect(
      await screen.findAllByText("1 in the last 4 weeks · 0.3 per week"),
    ).toHaveLength(3);
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(2);

    await db.exercises.update(example.squat.id, { muscleGroupIds: [] });
    expect(
      await screen.findByText("No muscle groups trained in the last 4 weeks."),
    ).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("wraps a 40-character group name and renders many groups as a growing list", async () => {
    const db = databases.open();
    const longName = "A".repeat(40);
    const ids = await db.muscleGroups.toCollection().primaryKeys();
    await db.muscleGroups.update(ids[0], { name: longName });
    const exercise = loadExercise("Long", {
      muscleGroupIds: ids.map(String),
    });
    await db.exercises.add(exercise);
    await db.workoutSessions.add(
      finishedSession({
        startedAt: "2026-12-17T18:00:00.000Z",
        entries: [[exercise, 1]],
      }),
    );
    const { container } = render(withAppShell(<ProgressScreen />, { db }));
    const name = await screen.findByText(longName);
    expect(name.parentElement?.style.overflowWrap).toBe("anywhere");
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(ids.length);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("ignores a malformed exercise record without crashing", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.table(db.exercises.name).put({
      ...example.pushUp,
      name: 42,
      muscleGroupIds: "Peito",
    });
    render(withAppShell(<ProgressScreen />, { db }));
    expect(
      await screen.findByText("5 in the last 4 weeks · 1.3 per week"),
    ).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText(/Exercises not counted .*: 3 /)).toBeTruthy(),
    );
  });

  it("shows the unreadable note alone when nothing is in the window and only that one is unreadable", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[5]);
    await db.table(db.workoutSessions.name).add(example.unreadable);
    render(withAppShell(<ProgressScreen />, { db }));
    expect(
      await screen.findByText("0 in the last 4 weeks · 0.0 per week"),
    ).toBeTruthy();
    expect(
      screen.getByText("Unreadable workout records skipped: 1."),
    ).toBeTruthy();
    expect(screen.queryByText(/not counted/)).toBeNull();
  });
});
