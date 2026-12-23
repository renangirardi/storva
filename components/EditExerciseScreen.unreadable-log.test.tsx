import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  renderEditScreen,
  unreadableState,
} from "@/testing/editExerciseHarness";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import ExerciseList from "./ExerciseList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, criterion 6: the log.
const databases = testDatabaseFactory("storva-edit-unreadable-log-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

const lines = () =>
  vi.mocked(console.warn).mock.calls.map((call) => String(call[0]));

describe("the log of an unreadable exercise", () => {
  it("writes one warn over the edit screen and the list, without name or id", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await addRawExercises(db, withNullMeasurement(bench));
    const edit = renderEditScreen(db, `id=${bench.id}`);
    await unreadableState();
    edit.unmount();

    render(withAppShell(<ExerciseList />, { db }));
    await screen.findByText("Unreadable exercises");

    expect(lines()).toHaveLength(1);
    expect(JSON.parse(lines()[0])).toEqual({
      timestamp: expect.any(String),
      level: "warn",
      message: "Exercise can't be read",
      context: { issuePaths: ["measurement"] },
    });
    expect(lines()[0]).not.toContain("Bench");
    expect(lines()[0]).not.toContain(bench.id);
  });

  it("logs nothing for damage only in muscleGroupIds", async () => {
    const db = databases.open();
    await seededGroupId(db);
    const bench = loadExercise("Bench press");
    await addRawExercises(db, { ...bench, muscleGroupIds: 5 });
    const edit = renderEditScreen(db, `id=${bench.id}`);
    await screen.findByRole("textbox", { name: "Name" });
    edit.unmount();

    render(withAppShell(<ExerciseList />, { db }));

    await waitFor(() => expect(screen.getByText(/Bench press/)).toBeTruthy());
    expect(lines()).toEqual([]);
  });
});
