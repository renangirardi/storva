import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setWorkoutArchived } from "@/lib/db/setWorkoutArchived";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import HistoryList from "./HistoryList";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature Brief docs/features/workout-archive.md, criterion 5: the
// /session, /history and Home views after archiving a workout mid-session.

const databases = testDatabaseFactory("storva-session-archive-test");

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

describe("session of an archived workout (workout-archive criterion 5)", () => {
  it("still shows Push day with its sets on /session, finishes into /history", async () => {
    const db = databases.open();
    const { workout } = await seedPushDaySession(db);
    await setWorkoutArchived(db, workout.id, true, new Date());
    const user = userEvent.setup();
    const session = render(withAppShell(<SessionScreen />, { db }));

    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
      "Push day",
    );
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByLabelText("Done, set 1 of Bench press"));
    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    await user.click(await screen.findByRole("button", { name: "Finish" }));
    await screen.findByText("Workout saved.");
    session.unmount();

    render(withAppShell(<HistoryList />, { db }));
    expect(await screen.findByRole("link", { name: /^Push day/ })).toBeTruthy();
  });
});
