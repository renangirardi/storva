import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { damageGroup } from "@/testing/unreadableMuscleGroupFixtures";
import ExerciseList from "./ExerciseList";

// unreadable-muscle-group-records criterion 5: the badges on /exercises.
const databases = testDatabaseFactory("storva-exercise-list-groups-unread");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("criterion 5: /exercises badges beside an unreadable group", () => {
  it("shows Tríceps only, or No muscle groups", async () => {
    const db = databases.open();
    await db.open();
    const costas = await seededGroupId(db, "Costas");
    const triceps = await seededGroupId(db, "Tríceps");
    await db.exercises.bulkAdd([
      loadExercise("Dip", { muscleGroupIds: [costas, triceps] }),
      loadExercise("Row", { muscleGroupIds: [costas] }),
    ]);
    await damageGroup(db, "Costas", { name: {} });

    render(withAppShell(<ExerciseList />, { db }));
    await screen.findByText("Tríceps");

    const [dip, row] = screen.getAllByRole("link", { name: /Dip|Row/ });
    const badges = (link: HTMLElement) =>
      Array.from(link.lastElementChild!.children, (badge) => badge.textContent);
    expect(badges(dip)).toEqual(["Tríceps"]);
    expect(badges(row)).toEqual(["No muscle groups"]);
  });
});
