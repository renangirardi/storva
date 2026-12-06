import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { fixtureId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { deleteRawRecord } from "@/testing/rawIndexedDb";
import {
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { expectLeadingActionIcon } from "@/testing/actionIcon";
import StartWorkoutSection from "./StartWorkoutSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-start-section-test";
const databases = testDatabaseFactory(DATABASE_NAME);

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

describe("StartWorkoutSection", () => {
  it("lists every workout A-Z with its exercise count and a Start button named after it (criterion 1)", async () => {
    await renderSection(async (db) => {
      const { bench, running } = await seedPushDay(db);
      await db.workouts.bulkAdd([
        storedWorkout("legs", [running.id]),
        storedWorkout("Full body", [bench.id, running.id]),
      ]);
    });

    const region = screen.getByRole("region", { name: "Start a workout" });
    const rows = await within(region).findAllByRole("listitem");
    expect(
      rows.map((row) => row.querySelectorAll("span")[0].textContent),
    ).toEqual(["Full body", "legs", "Push day"]);
    // home-workout-exercise-count criterion 8: "the expected value
    // `"2 exercises · Bench press, Running"` becomes `"2 exercises"`".
    expect(rows[2].querySelectorAll("span")[1].textContent).toBe("2 exercises");
    const start = within(rows[2]).getByRole("button", {
      name: "Start, Push day",
    });
    expect(start.textContent).toBe("Start");
  });

  it("shows No workouts yet. and a New workout link with no workouts (criterion 1)", async () => {
    await renderSection(async () => {});

    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "New workout" }).getAttribute("href"),
    ).toBe("/workouts/new");
  });

  it("starts the workout and opens /session (criterion 2)", async () => {
    const { db, user } = await renderSection(seedPushDay);

    await user.click(
      await screen.findByRole("button", { name: "Start, Push day" }),
    );

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    const [session] = await db.workoutSessions.toArray();
    expect(session).toMatchObject({
      status: "in-progress",
      workoutName: "Push day",
      startedAt: SAME_DAY.toISOString(),
    });
  });

  it("opens the existing session and creates nothing while one is in progress (criterion 3)", async () => {
    const { db, user } = await renderSection(async (db) => {
      const { bench } = await seedPushDaySession(db);
      await db.workouts.add(storedWorkout("Legs", [bench.id]));
    });

    await user.click(
      await screen.findByRole("button", { name: "Start, Legs" }),
    );

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("creates one session for two Start taps in a row (criterion 3)", async () => {
    const { db } = await renderSection(seedPushDay);
    const start = await screen.findByRole("button", {
      name: "Start, Push day",
    });

    fireEvent.click(start);
    fireEvent.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalled());
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("says a workout with a missing exercise must be edited first (criterion 4)", async () => {
    const { db, user } = await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.add(storedWorkout("Imported", [bench.id, fixtureId()]));
    });

    await user.click(
      await screen.findByRole("button", { name: "Start, Imported" }),
    );

    const row = screen
      .getByRole("button", { name: "Start, Imported" })
      .closest("li")!;
    expect((await within(row).findByRole("alert")).textContent).toBe(
      "This workout has a missing exercise. Edit the workout before starting it.",
    );
    expect(await db.workoutSessions.count()).toBe(0);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("says a workout deleted in another window no longer exists (criterion 4)", async () => {
    const { db, user } = await renderSection(seedPushDay);
    const start = await screen.findByRole("button", {
      name: "Start, Push day",
    });
    const workoutId = (await db.workouts.toArray())[0].id;
    // Deleted elsewhere; this window's list has not caught up.
    await deleteRawRecord(DATABASE_NAME, "workouts", workoutId);

    await user.click(start);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This workout no longer exists.",
    );
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("shows Couldn't start and logs when the start fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { db, user } = await renderSection(seedPushDay);
    const start = await screen.findByRole("button", {
      name: "Start, Push day",
    });
    vi.spyOn(db.workoutSessions, "add").mockRejectedValueOnce(
      new Error("Quota exceeded"),
    );

    await user.click(start);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't start the workout. Try again.",
    );
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it("shows a workout name with markup as plain text", async () => {
    await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.clear();
      await db.workouts.add(storedWorkout("<b>Legs</b>", [bench.id]));
    });

    const row = (await screen.findByText("<b>Legs</b>")).closest("li")!;
    expect(row.querySelector("b")).toBeNull();
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = await renderSection(seedPushDay);
    await screen.findByRole("button", { name: "Start, Push day" });

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("StartWorkoutSection action icons (ui-icons-actions-lists criterion 2)", () => {
  it("puts the start icon first in each Start button, keeping its text and name", async () => {
    await renderSection(async (db) => {
      const { bench } = await seedPushDay(db);
      await db.workouts.add(storedWorkout("Full body", [bench.id]));
    });

    const region = screen.getByRole("region", { name: "Start a workout" });
    await within(region).findAllByRole("listitem");
    for (const name of ["Full body", "Push day"]) {
      const start = within(region).getByRole("button", {
        name: `Start, ${name}`,
      });
      expectLeadingActionIcon(start, "lucide-play");
      expect(start.textContent).toBe("Start");
    }
  });

  it("adds no row icon besides the Start button's own (Open question 8)", async () => {
    await renderSection(seedPushDay);

    const region = screen.getByRole("region", { name: "Start a workout" });
    const [row] = await within(region).findAllByRole("listitem");
    expect(row.querySelectorAll("svg")).toHaveLength(1);
  });

  it("puts the add icon first in the empty state's New workout link (edge case: empty list)", async () => {
    await renderSection(async () => {});

    await screen.findByText("No workouts yet.");
    const link = screen.getByRole("link", { name: "New workout" });
    expectLeadingActionIcon(link, "lucide-plus");
    expect(link.textContent).toBe("New workout");
    expect(link.getAttribute("href")).toBe("/workouts/new");
  });
});
