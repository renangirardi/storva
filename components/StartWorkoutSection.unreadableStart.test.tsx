import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { button, findButton, renderHome } from "@/testing/homeScreen";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  deleteRawRecord,
  putRawRecord,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  SAME_DAY,
  seedPushDay,
  sessionOf,
  setDeviceClock,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import { damageExercise } from "@/testing/unreadableExerciseFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-start, criteria 4 and 5 in Home's row. A raw
// write leaves the row on screen, because live reads do not see it.
const DATABASE_NAME = "storva-home-unreadable-start-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const REFUSED =
  "This workout can't be read, so it can't be started. Delete it in Workouts instead.";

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

async function setup() {
  const db = databases.open();
  const seeded = await seedPushDay(db);
  const view = renderHome(db);
  const start = await findButton("Start, Push day");
  const damaged = { ...seeded.workout, createdAt: "yesterday" };
  const damage = () => putRawRecord(DATABASE_NAME, "workouts", damaged);
  return { db, ...seeded, ...view, start, damaged, damage };
}

const rowAlert = async (start: HTMLElement) => {
  const alert = await screen.findByRole("alert");
  expect(start.closest("li")!.contains(alert)).toBe(true);
  return alert.textContent;
};

const logged = (spy: typeof console.warn) =>
  vi.mocked(spy).mock.calls.map(([line]) => JSON.parse(String(line)));

describe("Start of a workout damaged after it was listed (criterion 4)", () => {
  it("shows the refusal in the row and does not open /session", async () => {
    const { db, user, start, damage } = await setup();
    await damage();

    await user.click(start);

    expect(await rowAlert(start)).toBe(REFUSED);
    await act(async () => {});
    expect(routerPush).not.toHaveBeenCalled();
    expect(await db.workoutSessions.count()).toBe(0);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("opens /session when a readable session is in progress", async () => {
    const { user, start, damage, workout, bench, running } = await setup();
    await damage();
    await putRawRecord(DATABASE_NAME, "workout_sessions", {
      ...sessionOf(workout, [bench, running]),
    });

    await user.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the existing refusal when only an unreadable session is in progress", async () => {
    const { db, user, start, damage } = await setup();
    await damage();
    // Written through Dexie: Home hides this refusal while it sees no
    // unreadable session.
    await act(() => addRawSessions(db, unreadableRecord()));
    await findButton("Discard workout that can't be read");

    await user.click(start);

    // The session's own section has alerts of its own.
    expect(
      await screen.findByText(
        "Another workout in progress can't be read. Discard it above before starting this one.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(REFUSED)).toBeNull();
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("shows the workout refusal, logging no exercise, when Bench press is unreadable too", async () => {
    const { db, user, start, damage, bench } = await setup();
    await damage();
    await damageExercise(db, bench.id, { measurement: null });
    vi.mocked(console.warn).mockClear();

    await user.click(start);

    expect(await rowAlert(start)).toBe(REFUSED);
    await act(async () => {});
    expect(logged(console.warn).map((line) => line.message)).not.toContain(
      "Exercise can't be read",
    );
  });

  it("starts a changed but readable workout with what is stored", async () => {
    const { db, user, start, workout } = await setup();
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...workout,
      name: "Pull day",
      items: workout.items.map((item) => ({ ...item, plannedSets: 5 })),
    });

    await user.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(await db.workoutSessions.toArray()).toMatchObject([
      {
        workoutName: "Pull day",
        exercises: [{ plannedSets: 5 }, { plannedSets: 5 }],
      },
    ]);
  });

  it("says a deleted workout no longer exists and logs nothing", async () => {
    const { user, start, workout } = await setup();
    await deleteRawRecord(DATABASE_NAME, "workouts", workout.id);

    await user.click(start);

    expect(await rowAlert(start)).toBe("This workout no longer exists.");
    expect(console.warn).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("moves the workout to Unreadable workouts once the list catches up", async () => {
    const { db, user, start, damage, damaged } = await setup();
    await damage();
    await user.click(start);
    await screen.findByText(REFUSED);

    await act(() => db.workouts.put(damaged));

    await screen.findByRole("region", { name: "Unreadable workouts" });
    await screen.findByText("No other workouts.");
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it("keeps the refusal after a repair until the next tap, which starts", async () => {
    const { db, user, start, damage, workout } = await setup();
    await damage();
    await user.click(start);
    await screen.findByText(REFUSED);

    await act(() => db.workouts.put({ ...workout, name: "Push day 2" }));
    await findButton("Start, Push day 2");
    expect(screen.getByText(REFUSED)).toBeTruthy();
    await user.click(button("Start, Push day 2"));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    await waitFor(() => expect(screen.queryByText(REFUSED)).toBeNull());
  });

  it("makes one attempt on a double tap", async () => {
    const { start, damage } = await setup();
    await damage();
    const reads = spyOnStore("workouts", "get");

    act(() => {
      fireEvent.click(start);
      fireEvent.click(start);
    });

    await screen.findByText(REFUSED);
    await act(async () => {});
    expect(reads.calls).toBe(1);
  });
});

describe("the log of a refused Start (criterion 5)", () => {
  it("adds no line when Home had already logged that record", async () => {
    const { db, user, workout, damaged, damage } = await setup();
    await act(() => db.workouts.put(damaged));
    await screen.findByRole("region", { name: "Unreadable workouts" });
    await act(() => db.workouts.put(workout));
    const start = await findButton("Start, Push day");
    expect(logged(console.warn)).toMatchObject([
      { message: "Workout can't be read" },
    ]);
    await damage();

    await user.click(start);

    expect(await rowAlert(start)).toBe(REFUSED);
    await act(async () => {});
    expect(logged(console.warn)).toHaveLength(1);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("says Start failed, with one error line, when reading the workout fails", async () => {
    const { db, user, start } = await setup();
    const reads = spyOnStore("workouts", "get", () => true);

    await user.click(start);

    expect(await rowAlert(start)).toBe(
      "Couldn't start the workout. Try again.",
    );
    expect(reads.failures).toBe(1);
    expect(logged(console.error)).toMatchObject([
      { message: "Starting a workout session failed" },
    ]);
    expect(await db.workoutSessions.count()).toBe(0);
  });
});
