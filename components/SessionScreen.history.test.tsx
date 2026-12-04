import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import {
  loadSet,
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  withEntry,
} from "@/testing/sessionFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-session-history-link-test");

beforeEach(() => {
  setDeviceClock(SAME_DAY);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

describe("SessionScreen post-finish link (workout-history criterion 23)", () => {
  it("links View in history, before Home, to the session's detail", async () => {
    const db = databases.open();
    const seeded = await seedPushDaySession(db);
    const session = withEntry(seeded.session, 0, { sets: [loadSet(12, 8)] });
    await db.workoutSessions.put(session);
    const user = userEvent.setup();
    const view = render(withAppShell(<SessionScreen />, { db }));

    await user.click(
      await screen.findByRole("button", { name: "Finish workout" }),
    );
    await user.click(await screen.findByRole("button", { name: "Finish" }));
    await screen.findByText("Workout saved.");

    const links = screen.getAllByRole("link");
    const href = `/history/entry?id=${encodeURIComponent(session.id)}`;
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["View in history", href],
      ["Home", "/"],
    ]);
    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedBy: "finish",
    });

    view.unmount();
    setSearchParams(href.split("?")[1]);
    render(withAppShell(<HistoryEntryScreen />, { db }));
    expect(await screen.findByText("Set 1: 12 kg x 8 reps")).toBeTruthy();
    expect(screen.getByText("Took 2:55:00")).toBeTruthy();
  });
});
