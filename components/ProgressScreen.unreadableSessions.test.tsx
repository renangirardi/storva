import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import {
  addRawSessions,
  localTime,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import {
  EMPTY_TEXT,
  legDay,
  legDayZeroReps,
} from "@/testing/unreadableHistoryFixtures";
import ProgressScreen from "./ProgressScreen";

// unreadable-session-records criterion 6: `/progress`.
const databases = testDatabaseFactory("storva-progress-unknown-status");
const skipped = (count: number) =>
  `Unreadable workout records skipped: ${count}.`;

beforeEach(() => {
  setDeviceClock(localTime(2026, 11, 2, 12, 0));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await databases.dispose();
});

/** The screen's whole text once `/progress` has read `records`. */
async function progressText(records: Record<string, unknown>[], ready: string) {
  const db = databases.open();
  const { bench, running } = historyPushDay();
  await db.exercises.bulkAdd([bench, running]);
  await addRawSessions(db, ...records);
  const view = render(withAppShell(<ProgressScreen />, { db }));
  await screen.findByText(ready);
  const text = view.container.textContent!;
  view.unmount();
  await databases.dispose();
  return text;
}

const pushDayRecord = () => ({ ...historyPushDay().session });

describe("/progress with unreadable records (criterion 6)", () => {
  it("counts 3 skipped and leaves the other figures those of Push day alone", async () => {
    const push = pushDayRecord();
    const alone = await progressText([push], "All workouts");

    const mixed = await progressText(
      [
        push,
        legDayZeroReps(),
        { id: "odd" },
        { id: 7, status: null },
        legDay({ id: "running", status: "in-progress", startedAt: "bad" }),
      ],
      skipped(3),
    );

    expect(alone).toContain("in the last 4 weeks");
    expect(alone).not.toContain("skipped");
    expect(mixed).toBe(alone + skipped(3));
  });

  it("says there is nothing yet and 1 skipped with only a bare record", async () => {
    const text = await progressText([{ id: "odd" }], skipped(1));

    expect(text).toContain(EMPTY_TEXT);
  });

  it("counts an unknown status whatever its date", async () => {
    const text = await progressText(
      [legDay({ status: "paused", startedAt: "2001-01-01T10:00:00.000Z" })],
      skipped(1),
    );

    expect(text).toContain(EMPTY_TEXT);
  });

  it("shows no line for a session in progress alone", async () => {
    const text = await progressText(
      [legDayZeroReps({ status: "in-progress" })],
      EMPTY_TEXT,
    );

    expect(text).not.toContain("skipped");
  });
});
