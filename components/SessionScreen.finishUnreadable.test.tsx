import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { SAME_DAY, setDeviceClock } from "@/testing/sessionFixtures";
import {
  damageExercise,
  seedDoneSession,
} from "@/testing/unreadableExerciseFixtures";
import SessionScreen from "./SessionScreen";

// unreadable-exercise-at-finish criterion 1 through the screen.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-finish-unreadable-screen-test");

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

describe("Finish workout with an unreadable exercise (criterion 1)", () => {
  it.each([
    ["measurement: null", { measurement: null }],
    ["an empty name", { name: "" }],
    ["muscleGroupIds as text", { muscleGroupIds: "Peito" }],
  ])(
    "shows Workout saved. and the unreadable line with %s",
    async (_name, damage) => {
      const db = databases.open();
      const { bench, running, session } = await seedDoneSession(db);
      const damaged = await damageExercise(db, bench.id, damage);
      const user = userEvent.setup();
      render(withAppShell(<SessionScreen />, { db }));

      await user.click(
        await screen.findByRole("button", { name: "Finish workout" }),
      );
      await user.click(await screen.findByRole("button", { name: "Finish" }));

      expect(await screen.findByText("Workout saved.")).toBeTruthy();
      expect(
        screen.queryByText("Couldn't finish the workout. Try again."),
      ).toBeNull();
      expect(
        within(screen.getByRole("list"))
          .getAllByRole("listitem")
          .map((li) => li.textContent),
      ).toEqual([
        "Bench press: defaults not updated, the exercise can't be read.",
        "Running: 40:00 · rest 60s",
      ]);
      expect(await db.workoutSessions.get(session.id)).toMatchObject({
        status: "finished",
        finishedBy: "finish",
      });
      expect(await db.exercises.get(bench.id)).toEqual(damaged);
      expect(await db.exercises.get(running.id)).toMatchObject({
        measurement: { kind: "duration", defaultDurationSec: 2400 },
      });
    },
  );
});
