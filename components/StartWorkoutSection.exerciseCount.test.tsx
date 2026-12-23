import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { Exercise } from "@/lib/domain/exercise";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { fixtureId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  SAME_DAY,
  seedPushDay,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import StartWorkoutSection from "./StartWorkoutSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: home-workout-exercise-count. Home rows show the exercise count only.
const databases = testDatabaseFactory("storva-start-section-count-test");

beforeEach(() => setDeviceClock(SAME_DAY));

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function renderSection(seed: (db: StorvaDatabase) => Promise<unknown>) {
  const db = databases.open();
  await seed(db);
  const user = userEvent.setup();
  const view = render(<StartWorkoutSection db={db} />);
  return { db, user, ...view };
}

function region(): HTMLElement {
  return screen.getByRole("region", { name: "Start a workout" });
}

/** The row's second line: the count `span` under the name. */
async function countLine(workoutName: string): Promise<string | null> {
  const start = await within(region()).findByRole("button", {
    name: `Start, ${workoutName}`,
  });
  return start.closest("li")!.querySelectorAll("span")[1].textContent;
}

describe("StartWorkoutSection exercise count (home-workout-exercise-count)", () => {
  it("shows exactly 2 exercises for a workout with 2 items (criterion 1)", async () => {
    await renderSection(seedPushDay);

    expect(await countLine("Push day")).toBe("2 exercises");
  });

  it("shows exactly 1 exercise for a workout with 1 item (criterion 2)", async () => {
    await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.add(storedWorkout("Chest", [bench.id]));
    });

    expect(await countLine("Chest")).toBe("1 exercise");
  });

  it("shows no exercise name or separator in the section (criterion 4)", async () => {
    await renderSection(seedPushDay);
    await within(region()).findAllByRole("listitem");

    const text = region().textContent!;
    expect(text).not.toContain("Bench press");
    expect(text).not.toContain("Running");
    expect(text).not.toContain("·");
  });

  it("counts an exercise deleted from the library without warning on the row (criterion 5)", async () => {
    const { db, user } = await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.add(storedWorkout("Imported", [bench.id, fixtureId()]));
    });

    expect(await countLine("Imported")).toBe("2 exercises");
    const row = screen
      .getByRole("button", { name: "Start, Imported" })
      .closest("li")!;
    expect(row.textContent).not.toContain("Missing exercise");
    expect(within(row).queryByRole("alert")).toBeNull();

    await user.click(
      within(row).getByRole("button", { name: "Start, Imported" }),
    );

    expect((await within(row).findByRole("alert")).textContent).toBe(
      "This workout has a missing exercise. Edit the workout before starting it.",
    );
    expect(await db.workoutSessions.count()).toBe(0);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("keeps the Start button's name and text next to the count (criterion 6)", async () => {
    await renderSection(seedPushDay);

    const start = await within(region()).findByRole("button", {
      name: "Start, Push day",
    });
    expect(start.textContent).toBe("Start");
  });

  it("does not list a stored record with an empty items array (unreadable)", async () => {
    await renderSection(async (db) => {
      await seedPushDay(db);
      // Not possible through the form; old or damaged data could hold it.
      await db.workouts.add({ ...storedWorkout("Empty", []), items: [] });
    });

    await countLine("Push day");
    expect(screen.queryByRole("button", { name: "Start, Empty" })).toBeNull();
  });

  it("does not list a workout with an exercise stored twice (unreadable)", async () => {
    await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.add(storedWorkout("Twice", [bench.id, bench.id]));
    });

    await countLine("Push day");
    expect(screen.queryByRole("button", { name: "Start, Twice" })).toBeNull();
  });

  it("has no detectable accessibility violations with count lines (criterion 9)", async () => {
    const { container } = await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.add(storedWorkout("Chest", [bench.id]));
      await db.workouts.add(storedWorkout("Imported", [fixtureId()]));
    });
    await within(region()).findAllByRole("listitem");

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("StartWorkoutSection states still wait on the exercise list (Open question 1, option a)", () => {
  it("says Loading... on the first render", async () => {
    await renderSection(seedPushDay);

    expect(within(region()).getByRole("status").textContent).toBe("Loading...");
    await within(region()).findAllByRole("listitem");
  });

  it("keeps Loading... until the exercise list arrives, then shows the count", async () => {
    const db = databases.open();
    await seedPushDay(db);
    const exercises = await db.exercises.toArray();
    let release: (value: Exercise[]) => void = () => {};
    vi.spyOn(db.exercises, "toArray").mockImplementation(
      () =>
        new Promise<Exercise[]>((resolve) => {
          release = resolve;
        }) as ReturnType<StorvaDatabase["exercises"]["toArray"]>,
    );
    const workoutsRead = vi.spyOn(db.workouts, "toArray");

    render(<StartWorkoutSection db={db} />);
    await waitFor(() => expect(workoutsRead).toHaveBeenCalled());
    await workoutsRead.mock.results[0].value;
    // Let the workouts result reach the component before checking.
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(within(region()).getByRole("status").textContent).toBe("Loading...");
    expect(within(region()).queryByRole("listitem")).toBeNull();

    release(exercises);

    expect(await countLine("Push day")).toBe("2 exercises");
  });

  it("shows the load failure message when the exercise list fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    await seedPushDay(db);
    // Storage failing underneath (IndexedDB is the external boundary here).
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    render(<StartWorkoutSection db={db} />);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your workouts. Reload storva to try again.",
    );
    expect(screen.queryByRole("listitem")).toBeNull();
  });
});
