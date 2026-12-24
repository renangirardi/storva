import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { addRawSessions, localTime } from "@/testing/sessionFixtures";
import {
  EMPTY_TEXT,
  FINISHED_TEXT,
  legDay,
  legDayZeroReps,
  pushDay,
  ROW_DELETE,
  UNKNOWN_STATUS_TEXT,
} from "@/testing/unreadableHistoryFixtures";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 1: unknown status in the list.
const databases = testDatabaseFactory("storva-history-unknown-status");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderWith(...records: Record<string, unknown>[]) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  return render(withAppShell(<HistoryList />, { db }));
}

async function rows(): Promise<HTMLElement[]> {
  return within(await screen.findByRole("list")).getAllByRole("listitem");
}

const lines = (row: HTMLElement) =>
  [...row.querySelectorAll("p")].map((line) => line.textContent);

function withoutStatus() {
  const record = legDay();
  delete record.status;
  return record;
}

describe("HistoryList with an unknown status (criterion 1)", () => {
  it.each([
    ["missing", withoutStatus()],
    ["null", legDay({ status: null })],
    ["{}", legDay({ status: {} })],
    ["5", legDay({ status: 5 })],
    ['""', legDay({ status: "" })],
    ['"paused"', legDay({ status: "paused" })],
    ['"Finished"', legDay({ status: "Finished" })],
  ])("lists Leg day above Push day when status is %s", async (_, record) => {
    await renderWith({ ...pushDay() }, record);

    const [first, second] = await rows();

    expect(lines(first)).toEqual([
      "Unreadable workout",
      "Leg day",
      "1 Dec 2026, 18:00",
      UNKNOWN_STATUS_TEXT,
    ]);
    expect(second.textContent).toContain("Push day");
  });

  it("keeps the finished-workout text for a damaged finished record", async () => {
    await renderWith({ ...pushDay() }, legDayZeroReps());

    const [first] = await rows();

    expect(lines(first).at(-1)).toBe(FINISHED_TEXT);
  });

  it.each([
    ["readable", legDay({ status: "in-progress" })],
    ["unreadable", legDayZeroReps({ status: "in-progress" })],
  ])("leaves out a %s session in progress", async (_, record) => {
    await renderWith({ ...pushDay() }, record);

    expect(await rows()).toHaveLength(1);
    expect(screen.queryByText("Leg day")).toBeNull();
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it("shows a bare record alone, with no details, and is not empty", async () => {
    await renderWith({ id: "odd" });

    const [only] = await rows();

    expect(lines(only)).toEqual(["Unreadable workout", UNKNOWN_STATUS_TEXT]);
    expect(screen.queryByText(EMPTY_TEXT)).toBeNull();
  });

  it("counts it as one entry: alone on page 2 after 20 readable ones", async () => {
    setSearchParams("page=2");
    await renderWith(
      { id: "odd" },
      ...Array.from({ length: 20 }, (_, day) => ({
        ...historyPushDay({ startedAt: localTime(2026, 9, day + 1) }).session,
      })),
    );

    const only = await rows();

    expect(screen.getByText("Page 2 of 2")).toBeTruthy();
    expect(only).toHaveLength(1);
    expect(lines(only[0])).toEqual(["Unreadable workout", UNKNOWN_STATUS_TEXT]);
  });

  it("shows a name with markup as plain text, also in the dialog", async () => {
    const view = await renderWith(
      legDay({ id: 1, workoutName: "<b>Leg</b>", status: "paused" }),
    );
    await rows();

    expect(screen.getByText("<b>Leg</b>")).toBeTruthy();
    expect(view.container.querySelector("b")).toBeNull();
    screen.getByRole("button", { name: ROW_DELETE }).click();
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("(<b>Leg</b>, 1 Dec 2026, 18:00)");
  });
});
