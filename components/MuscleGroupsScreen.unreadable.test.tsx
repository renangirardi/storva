import { screen, render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import MuscleGroupsScreen from "./MuscleGroupsScreen";

// Feature: unreadable-exercise-editing, criterion 5: the group delete message.
const databases = testDatabaseFactory("storva-muscle-groups-unreadable-test");
const BLOCKED =
  "This muscle group is used by these exercises: Bench press (unreadable), Dips, Unreadable exercise. Remove it from them first.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  await db.open();
  const triceps = await seededGroupId(db, "Tríceps");
  const linked = (name: string) =>
    loadExercise(name, { muscleGroupIds: [triceps] });
  // Added in an order that is not the order shown.
  const records = [
    { ...linked("Cable"), name: {} },
    linked("Dips"),
    withNullMeasurement(linked("Bench press")),
  ];
  const user = userEvent.setup();
  render(withAppShell(<MuscleGroupsScreen />, { db }));
  await screen.findByLabelText("New muscle group");
  const link = () => addRawExercises(db, ...records);
  const deleteTriceps = () =>
    user.click(screen.getByRole("button", { name: "Delete Tríceps" }));
  return { db, user, triceps, link, deleteTriceps };
}

describe("deleting a muscle group that unreadable exercises are linked to", () => {
  it("opens no dialog, deletes nothing and names each one A-Z", async () => {
    const { db, triceps, link, deleteTriceps } = await setup();
    await link();

    await deleteTriceps();

    expect((await screen.findByRole("alert")).textContent).toBe(BLOCKED);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.muscleGroups.get(triceps)).toBeDefined();
  });

  it("shows the same text when they were linked while the dialog was open", async () => {
    const { db, user, triceps, link, deleteTriceps } = await setup();
    await deleteTriceps();
    await screen.findByRole("dialog");
    await link();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(BLOCKED);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await db.muscleGroups.get(triceps)).toBeDefined();
  });
});
