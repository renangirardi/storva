import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  DELETE_UNREADABLE,
  renderEditScreen,
  unreadableState,
} from "@/testing/editExerciseHarness";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { sessionOf } from "@/testing/sessionFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-list, criterion 5: deleting an exercise, on its
// edit screen.
const databases = testDatabaseFactory("storva-edit-unreadable-workouts-test");
const used = (names: string) =>
  `This exercise is used by these workouts: ${names}. Remove it from them first.`;
const ALL = used("Arms, Push day (unreadable), Unreadable workout");
const DAMAGED = used("Push day (unreadable), Unreadable workout");
const IN_WORKOUTS =
  "Unreadable workouts can't be edited. Delete them in Workouts instead.";
const LABEL = 'It shows there as "Unreadable exercise".';
const SESSION =
  "This exercise is part of the workout in progress. Finish or discard that workout first.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

/** `Arms`, then `Push day` with 0 sets and the same damage with another name. */
async function seed({
  arms = true,
  damaged = true,
  otherName = {} as unknown,
  unreadableBench = false,
  session = false,
} = {}) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await addRawExercises(
    db,
    unreadableBench ? withNullMeasurement(bench) : bench,
    squat,
  );
  const zeroSets = (name: unknown) =>
    ({
      ...storedWorkout("x", [bench.id, squat.id], { plannedSets: [0] }),
      name,
    }) as never;
  const armsRecord = storedWorkout("Arms", [bench.id]);
  if (damaged) {
    await db.workouts.bulkAdd([zeroSets(otherName), zeroSets("Push day")]);
  }
  if (arms) {
    await db.workouts.add(armsRecord);
  }
  if (session) {
    await db.workoutSessions.add(sessionOf(armsRecord, [bench]));
  }
  return { db, bench, squat, arms: armsRecord };
}

async function alertLines() {
  const alert = await screen.findByRole("alert");
  await act(async () => {});
  return Array.from(alert.querySelectorAll("p"), (p) => p.textContent);
}

async function tryDelete(seeded: Awaited<ReturnType<typeof seed>>) {
  const { db, bench } = seeded;
  const view = renderEditScreen(db, `id=${bench.id}`);
  const button = await screen.findByRole("button", {
    name: "Delete exercise",
  });
  await view.user.click(button);
  return view;
}

describe("a blocked delete on the edit screen", () => {
  it("names all three in one alert and says where to delete them", async () => {
    const seeded = await seed();

    const { container } = await tryDelete(seeded);

    expect(await alertLines()).toEqual([ALL, IN_WORKOUTS]);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await seeded.db.exercises.count()).toBe(2);
    expect(await seeded.db.workouts.count()).toBe(3);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each([
    ["blank", "   "],
    ["of 61 characters", "a".repeat(61)],
  ])("says Unreadable workout for a name %s", async (_label, otherName) => {
    await tryDelete(await seed({ otherName }));

    expect(await alertLines()).toEqual([ALL, IN_WORKOUTS]);
  });

  it("puts the in-progress line last", async () => {
    await tryDelete(await seed({ session: true }));

    expect(await alertLines()).toEqual([ALL, IN_WORKOUTS, SESSION]);
  });

  it("is worded as before with only readable workouts", async () => {
    await tryDelete(await seed({ damaged: false, session: true }));

    expect(await alertLines()).toEqual([used("Arms"), SESSION]);
  });

  it.each([
    ["with Arms", { arms: true }, [ALL, LABEL, IN_WORKOUTS]],
    ["without Arms", { arms: false }, [DAMAGED, IN_WORKOUTS]],
    [
      "with a session too",
      { session: true },
      [ALL, LABEL, IN_WORKOUTS, SESSION],
    ],
  ])(
    "orders the lines for an unreadable Bench press %s",
    async (_label, options, expected) => {
      const { db, bench } = await seed({ ...options, unreadableBench: true });
      const { user } = renderEditScreen(db, `id=${bench.id}`);
      await unreadableState();

      await user.click(screen.getByRole("button", { name: DELETE_UNREADABLE }));

      expect(await alertLines()).toEqual(expected);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await db.exercises.count()).toBe(2);
    },
  );

  it("is not blocked by a workout whose items is not a list", async () => {
    const seeded = await seed({ arms: false, damaged: false });
    await seeded.db.workouts.add({
      ...storedWorkout("Push day", []),
      items: "x",
    } as never);

    await tryDelete(seeded);

    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("after the damaged workouts are deleted on /workouts", () => {
  it("deletes Bench press once Arms no longer uses it", async () => {
    const seeded = await seed();
    const user = userEvent.setup();
    const list = render(withAppShell(<WorkoutList />, { db: seeded.db }));
    for (const name of [", 1 of 2", ""]) {
      await user.click(
        await screen.findByRole("button", {
          name: `Delete workout that can't be read${name}`,
        }),
      );
      await screen.findByRole("dialog");
      await user.click(screen.getByRole("button", { name: "Delete" }));
    }
    await waitFor(() =>
      expect(screen.queryByText("Unreadable workouts")).toBeNull(),
    );
    list.unmount();
    await seeded.db.workouts.put(
      storedWorkout("Arms", [seeded.squat.id], { id: seeded.arms.id }),
    );

    const view = await tryDelete(seeded);
    await screen.findByRole("dialog");
    await view.user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await seeded.db.exercises.toArray()).toEqual([seeded.squat]);
  });
});
