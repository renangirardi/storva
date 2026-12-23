import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import ExerciseList from "./ExerciseList";
import NewExerciseScreen from "./NewExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, criterion 4: saving beside a damaged
// exercise.
const databases = testDatabaseFactory("storva-new-exercise-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function create(name: string, ...records: object[]) {
  const db = databases.open();
  await addRawExercises(db, ...records);
  const user = userEvent.setup();
  const view = render(withAppShell(<NewExerciseScreen />, { db }));
  await user.type(await screen.findByRole("textbox", { name: "Name" }), name);
  await user.type(
    screen.getByRole("textbox", { name: "Default load (kg)" }),
    "10",
  );
  await user.click(screen.getByRole("checkbox", { name: "Peito" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  return { db, ...view };
}

const damagedBench = () => withNullMeasurement(loadExercise("Bench press"));

describe("creating beside an unreadable exercise of the same name", () => {
  it("leaves one normal row and one unreadable item in the library", async () => {
    const record = damagedBench();
    const { db, unmount } = await create("Bench press", record);
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    unmount();

    render(withAppShell(<ExerciseList />, { db }));

    await screen.findByText("Unreadable exercises");
    expect(screen.getAllByRole("link", { name: /Bench press/ })).toHaveLength(
      1,
    );
    expect(
      screen.getAllByRole("button", {
        name: "Delete exercise that can't be read",
      }),
    ).toHaveLength(1);
    expect(await db.exercises.toArray()).toContainEqual(record);
  });

  it("still refuses the name of a readable one and writes nothing", async () => {
    const { db } = await create(
      "BENCH PRESS",
      damagedBench(),
      loadExercise("Bench press"),
    );

    expect((await screen.findByRole("alert")).textContent).toBe(
      "An exercise with this name already exists.",
    );
    expect(await db.exercises.count()).toBe(2);
    expect(routerPush).not.toHaveBeenCalled();
  });
});
