import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { badgeStyle, missingBadgeStyle } from "@/styles/controls";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import ExerciseList from "./ExerciseList";

const databases = testDatabaseFactory("storva-exercise-list-groups-test");

afterEach(() => databases.dispose());

async function renderList() {
  const db = databases.open();
  await db.open();
  const peito = await seededGroupId(db);
  const triceps = await seededGroupId(db, "Tríceps");
  await db.exercises.bulkAdd([
    loadExercise("Bench press", { muscleGroupIds: [triceps, peito] }),
    loadExercise("Squat"),
    { ...loadExercise("Odd"), muscleGroupIds: "Peito" } as never,
  ]);
  const user = userEvent.setup();
  const view = render(withAppShell(<ExerciseList />, { db }));
  await screen.findByRole("list");
  return { db, user, peito, ...view };
}

function badgesOf(name: string): string[] {
  const link = screen.getByRole("link", { name: new RegExp(`^${name} `) });
  return Array.from(link.children[2].children).map((b) => b.textContent ?? "");
}

describe("ExerciseList muscle groups (exercise-muscle-groups, criterion 4)", () => {
  it("shows the groups A-Z on a third line, and No muscle groups when none shows", async () => {
    await renderList();

    expect(badgesOf("Bench press")).toEqual(["Peito", "Tríceps"]);
    expect(badgesOf("Squat")).toEqual(["No muscle groups"]);
    expect(badgesOf("Odd")).toEqual(["No muscle groups"]);
    const link = screen.getByRole("link", { name: /^Bench press / });
    expect(link.getAttribute("aria-label")).toBeNull();
    expect(link.textContent).toContain("PeitoTríceps");
    const [first] = Array.from(link.children[2].children) as HTMLElement[];
    expect(first.style.borderStyle).toBe(badgeStyle.borderStyle);
    const [none] = Array.from(
      screen.getByRole("link", { name: /^Squat / }).children[2].children,
    ) as HTMLElement[];
    expect(none.style.borderStyle).toBe(missingBadgeStyle.borderStyle);
  });

  it("shows a rename with no reload", async () => {
    const { db, peito } = await renderList();

    await act(() => db.muscleGroups.update(peito, { name: "Chest" }));

    await waitFor(() =>
      expect(badgesOf("Bench press")).toEqual(["Chest", "Tríceps"]),
    );
  });

  it("leaves the filter matching exercise names only", async () => {
    const { user } = await renderList();

    await user.type(
      screen.getByRole("textbox", { name: "Filter exercises" }),
      "Peito",
    );

    expect(screen.getByRole("status").textContent).toBe(
      'No exercises match "Peito".',
    );
  });

  it("passes axe", async () => {
    const { container } = await renderList();

    expect(await axe(container)).toHaveNoViolations();
    expect(within(container).getAllByRole("link")).toHaveLength(3);
  });
});
