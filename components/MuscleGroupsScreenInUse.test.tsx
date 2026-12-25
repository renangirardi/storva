import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import MuscleGroupsScreen from "./MuscleGroupsScreen";

const databases = testDatabaseFactory("storva-muscle-groups-in-use-test");
const BLOCKED =
  "This muscle group is used by these exercises: Bench press, Dips. Remove it from them first.";

afterEach(() => databases.dispose());

async function setup() {
  const db = databases.open();
  await db.open();
  const triceps = await seededGroupId(db, "Tríceps");
  const dips = loadExercise("Dips", { muscleGroupIds: [triceps] });
  const bench = loadExercise("Bench press", { muscleGroupIds: [triceps] });
  await db.exercises.bulkAdd([dips, bench]);
  const user = userEvent.setup();
  const view = render(withAppShell(<MuscleGroupsScreen />, { db }));
  await screen.findByLabelText("New muscle group");
  return { db, user, triceps, dips, bench, ...view };
}

const deleteButton = (name: string) =>
  screen.getByRole("button", { name: `Delete ${name}` });

describe("MuscleGroupsScreen delete block (exercise-muscle-groups, criterion 5)", () => {
  it("opens no dialog, deletes nothing and names the exercises as an alert", async () => {
    const { db, user, container } = await setup();

    await user.click(deleteButton("Tríceps"));

    expect((await screen.findByRole("alert")).textContent).toBe(BLOCKED);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(deleteButton("Tríceps"));
    expect(await db.muscleGroups.count()).toBe(11);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("opens the dialog once the exercises are gone, and deleting works", async () => {
    const { db, user, dips, bench } = await setup();
    await db.exercises.bulkDelete([dips.id, bench.id]);

    await user.click(deleteButton("Tríceps"));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByText("Tríceps")).toBeNull());
    expect(await db.muscleGroups.count()).toBe(10);
  });

  it("closes the dialog with the message when an exercise was linked meanwhile", async () => {
    const { db, user } = await setup();
    const peito = await seededGroupId(db);
    await user.click(deleteButton("Peito"));
    await screen.findByText(`Delete "Peito"? This can't be undone.`);
    await db.exercises.add(loadExercise("Fly", { muscleGroupIds: [peito] }));

    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This muscle group is used by these exercises: Fly. Remove it from them first.",
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(deleteButton("Peito")),
    );
    expect(await db.muscleGroups.get(peito)).toBeDefined();
  });
});
