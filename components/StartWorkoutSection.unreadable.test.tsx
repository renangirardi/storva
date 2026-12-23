import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { SAME_DAY, setDeviceClock } from "@/testing/sessionFixtures";
import {
  addRawExercises,
  damageExercise,
} from "@/testing/unreadableExerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import StartWorkoutSection from "./StartWorkoutSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-in-workouts, criteria 5 and 6 (log, axe).
const databases = testDatabaseFactory("storva-home-unreadable-test");
const UNREADABLE =
  "This workout has an unreadable exercise. Edit the workout before starting it.";
const MISSING =
  "This workout has a missing exercise. Edit the workout before starting it.";

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

type Items = readonly ("bench" | "squat" | "gone")[];

/** Home with `Push day`; `damage` is written over `Bench press`. */
async function renderHome(
  damage: Record<string, unknown> = { measurement: null },
  items: Items = ["bench", "squat"],
) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  await addRawExercises(db, bench, squat);
  await damageExercise(db, bench.id, damage);
  const ids = { bench: bench.id, squat: squat.id, gone: fixtureId() };
  const pushDay = storedWorkout(
    "Push day",
    items.map((item) => ids[item]),
  );
  await db.workouts.add(pushDay);
  const view = render(<StartWorkoutSection db={db} />);
  const start = await screen.findByRole("button", { name: "Start, Push day" });
  return { db, bench, start, user: userEvent.setup(), ...view };
}

async function expectRefusal(
  { db, start }: Awaited<ReturnType<typeof renderHome>>,
  message: string,
) {
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe(message);
  expect(start.closest("li")!.contains(alert)).toBe(true);
  await act(async () => {});
  expect(await db.workoutSessions.count()).toBe(0);
  expect(routerPush).not.toHaveBeenCalled();
  expect(console.error).not.toHaveBeenCalled();
}

describe("Start with an unreadable exercise (criterion 5)", () => {
  it("shows the count and no message before Start is tapped", async () => {
    const { start } = await renderHome();

    expect(start.closest("li")!.textContent).toContain("2 exercises");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["measurement is null", { measurement: null }],
    ['name is ""', { name: "" }],
    ["defaultRestSec is -5", { defaultRestSec: -5 }],
    ['createdAt is "yesterday"', { createdAt: "yesterday" }],
  ])("refuses in the row when the %s", async (_case, damage) => {
    const view = await renderHome(damage);

    await view.user.click(view.start);

    await expectRefusal(view, UNREADABLE);
  });

  it('opens /session when only muscleGroupIds is "Peito"', async () => {
    const { db, user, start } = await renderHome({ muscleGroupIds: "Peito" });

    await user.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it.each<[Items, string]>([
    [["bench", "gone"], UNREADABLE],
    [["gone", "bench"], MISSING],
  ])("lets the first of %j pick the message", async (items, message) => {
    const view = await renderHome(undefined, items);

    await view.user.click(view.start);

    await expectRefusal(view, message);
  });

  it("says Couldn't start and logs it for a database error", async () => {
    const { db, user, start } = await renderHome();
    const store = spyOnStore("exercises", "get", () => true);

    await user.click(start);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't start the workout. Try again.",
    );
    expect(store.failures).toBeGreaterThan(0);
    expect(vi.mocked(console.error).mock.calls[0][0]).toContain(
      "Starting a workout session failed",
    );
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("still opens the workout already in progress", async () => {
    const { db, bench, user, start } = await renderHome({});
    await user.click(start);
    await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(1));
    await damageExercise(db, bench.id, { measurement: null });

    await user.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(2));
    expect(routerPush).toHaveBeenLastCalledWith("/session");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(await db.workoutSessions.count()).toBe(1);
  });
});

describe("the log and accessibility of a refused Start (criterion 6)", () => {
  it("logs one warn over two taps, without name or id", async () => {
    const view = await renderHome();
    const { db, bench, user, start } = view;
    const reads = spyOnStore("exercises", "get");
    await user.click(start);
    await expectRefusal(view, UNREADABLE);
    const first = reads.calls;

    await user.click(start);
    await waitFor(() => expect(reads.calls).toBe(2 * first));
    // Queued behind the second Start's transaction, so it has finished.
    await db.transaction("rw", db.exercises, () => db.exercises.count());

    const lines = vi.mocked(console.warn).mock.calls.map(([line]) => line);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toEqual({
      timestamp: expect.any(String),
      level: "warn",
      message: "Exercise can't be read",
      context: { issuePaths: ["measurement"] },
    });
    expect(lines[0]).not.toContain("Bench");
    expect(lines[0]).not.toContain(bench.id);
  });

  it("has no axe violations, with and without the message", async () => {
    const { container, user, start } = await renderHome();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(start);
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });
});
