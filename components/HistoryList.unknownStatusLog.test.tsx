import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { addRawSessions } from "@/testing/sessionFixtures";
import {
  legDay,
  UNKNOWN_STATUS_TEXT,
} from "@/testing/unreadableHistoryFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";
import HistoryList from "./HistoryList";
import ProgressScreen from "./ProgressScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 6: the log. One test in this file, so
// that the once-per-app-run memory starts empty.
const databases = testDatabaseFactory("storva-unknown-status-log");
const KEY = "00000000-0000-4000-8000-000000c0ffee";

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("the unknown-status log", () => {
  it("warns once across the list, the detail and /progress, with issuePaths only", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    await addRawSessions(db, legDay({ id: KEY, status: "paused" }));

    const list = render(withAppShell(<HistoryList />, { db }));
    await screen.findByText(UNKNOWN_STATUS_TEXT);
    list.unmount();

    setSearchParams(`id=${KEY}`);
    const detail = render(withAppShell(<HistoryEntryScreen />, { db }));
    await screen.findByText(UNKNOWN_STATUS_TEXT);
    detail.unmount();

    render(withAppShell(<ProgressScreen />, { db }));
    await screen.findByText("Unreadable workout records skipped: 1.");

    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0][0]);
    expect(JSON.parse(line)).toEqual({
      timestamp: expect.any(String),
      level: "warn",
      message: "Workout with an unknown status can't be read",
      context: { issuePaths: ["status"] },
    });
    expect(line).not.toMatch(/paused|Leg day|c0ffee/);
  });
});
