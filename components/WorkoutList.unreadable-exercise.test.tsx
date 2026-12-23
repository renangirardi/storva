import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { SAME_DAY, setDeviceClock } from "@/testing/sessionFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import EditWorkoutScreen from "./EditWorkoutScreen";
import ExerciseList from "./ExerciseList";
import NewExerciseScreen from "./NewExerciseScreen";
import StartWorkoutSection from "./StartWorkoutSection";
import WorkoutList from "./WorkoutList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-list, criterion 5 and the screens that read the
// exercise list. `Push day` holds a null-measurement `Bench press`, then `Squat`.
const databases = testDatabaseFactory("storva-workouts-unreadable-test");

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function seeded() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await addRawExercises(db, withNullMeasurement(bench), squat);
  const pushDay = storedWorkout("Push day", [bench.id, squat.id]);
  await db.workouts.add(pushDay);
  setSearchParams(`id=${pushDay.id}`);
  return { db, bench, squat, pushDay, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole("button", { name });

async function renderEdit() {
  const seed = await seeded();
  const view = render(withAppShell(<EditWorkoutScreen />, { db: seed.db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { ...seed, ...view };
}

describe("Push day with an unreadable exercise (criterion 5)", () => {
  it("counts 2 exercises on /workouts and labels the badge Unreadable exercise", async () => {
    const { db } = await seeded();

    render(withAppShell(<WorkoutList />, { db }));

    const link = within(await screen.findByRole("list")).getAllByRole(
      "link",
    )[0];
    const [, count, badges] = link.querySelectorAll(":scope > span");
    expect(count.textContent).toBe("2 exercises");
    expect(Array.from(badges.children, (badge) => badge.textContent)).toEqual([
      "Unreadable exercise",
      "Squat",
    ]);
  });

  it("refuses Save and focuses Remove Unreadable exercise, with no defaults line", async () => {
    const { db, pushDay, user } = await renderEdit();
    expect(screen.getByText("1. Unreadable exercise")).toBeTruthy();
    expect(screen.queryByText(/Bench press/)).toBeNull();

    await user.click(button("Save"));

    expect(screen.getByRole("alert").textContent).toBe(
      "Remove the unreadable exercises before saving.",
    );
    expect(document.activeElement).toBe(button("Remove Unreadable exercise"));
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("offers Squat but not Bench press in the picker", async () => {
    const { user } = await renderEdit();

    await user.click(button("Add exercise"));

    const picker = await screen.findByRole("dialog", {
      name: "Add exercises",
    });
    expect(within(picker).getByRole("button", { name: /Squat/ })).toBeTruthy();
    expect(within(picker).queryByText("Bench press")).toBeNull();
  });

  it("lets the exercise be deleted once the row is removed and saved", async () => {
    const { db, squat, user, unmount } = await renderEdit();
    await user.click(button("Remove Unreadable exercise"));
    await user.click(button("Save"));
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    unmount();
    render(withAppShell(<ExerciseList />, { db }));

    await user.click(
      await screen.findByRole("button", {
        name: "Delete exercise that can't be read",
      }),
    );
    await screen.findByRole("dialog");
    await user.click(button("Delete"));

    await waitFor(() =>
      expect(screen.queryByText("Unreadable exercise")).toBeNull(),
    );
    expect(await db.exercises.toArray()).toEqual([squat]);
  });

  it("keeps Home's count, and Start creates no session", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user } = await seeded();
    render(<StartWorkoutSection db={db} />);
    const start = await screen.findByRole("button", {
      name: "Start, Push day",
    });
    const count = start.closest("li")!.querySelectorAll("span")[1];
    expect(count.textContent).toBe("2 exercises");

    await user.click(start);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This workout has an unreadable exercise. Edit the workout before starting it.",
    );
    await act(async () => {});
    expect(await db.workoutSessions.count()).toBe(0);
    expect(routerPush).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

describe("the exercise form's name check beside an unreadable exercise", () => {
  async function saveExercise(damaged: object, name: string) {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    await addRawExercises(db, damaged);
    const user = userEvent.setup();
    render(withAppShell(<NewExerciseScreen />, { db }));
    await user.type(await screen.findByRole("textbox", { name: "Name" }), name);
    await user.type(
      screen.getByRole("textbox", { name: "Default load (kg)" }),
      "10",
    );
    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(button("Save"));
    return { db };
  }

  it("saves its name, which it does not reserve", async () => {
    const { db } = await saveExercise(
      withNullMeasurement(loadExercise("Bench press")),
      "Bench press",
    );

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await db.exercises.count()).toBe(2);
  });

  it("saves while a stored name is not text", async () => {
    const { db } = await saveExercise(
      { ...loadExercise("Bench press"), name: {} },
      "Squat",
    );

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await db.exercises.count()).toBe(2);
  });
});
