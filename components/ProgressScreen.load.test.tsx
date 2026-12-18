import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { seededGroupId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedLoadExample } from "@/testing/loadIncreaseFixtures";
import { PROGRESS_NOW } from "@/testing/progressFixtures";
import ProgressScreen from "./ProgressScreen";

const databases = testDatabaseFactory("storva-progress-load-test");
const HEADING = "Load increase by muscle group";
const NONE =
  "No load increase to show yet. A load exercise needs at least two workouts in the last 12 weeks.";
const IN = " in the last 12 weeks · ";

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(PROGRESS_NOW);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function renderScreen(db: StorvaDatabase) {
  return render(withAppShell(<ProgressScreen />, { db }));
}

describe("ProgressScreen load section (progress-load-increase criterion 4)", () => {
  it("shows the headings, paragraph and ordered rows", async () => {
    const db = databases.open();
    await seedLoadExample(db);
    const { container } = renderScreen(db);

    const section = await screen.findByRole("region", { name: HEADING });
    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent),
    ).toEqual(["All workouts", "By muscle group", HEADING]);
    expect(
      within(section).getByText(
        /^Last 12 weeks: each load exercise's best done set/,
      ),
    ).toBeTruthy();
    const rows = within(section).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      `Ombros+20%${IN}1 exercise`,
      `Peito+4%${IN}2 exercises`,
      `Tríceps+4%${IN}1 exercise`,
      `Glúteos-4%${IN}1 exercise`,
      `Quadríceps-4%${IN}1 exercise`,
    ]);
    const frequency = "1 in the last 4 weeks · 0.3 per week";
    expect(screen.getAllByText(frequency)).toHaveLength(7);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts the load section after the not-counted note", async () => {
    const db = databases.open();
    await seedLoadExample(db);
    renderScreen(db);
    const note = await screen.findByText(/Exercises not counted/);
    const section = screen.getByRole("region", { name: HEADING });
    expect(
      note.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows group names as text, not markup", async () => {
    const db = databases.open();
    await seedLoadExample(db);
    await db.muscleGroups.update(await seededGroupId(db, "Peito"), {
      name: "<b>Chest</b>",
    });
    renderScreen(db);
    const section = await screen.findByRole("region", { name: HEADING });
    expect(within(section).getByText("<b>Chest</b>")).toBeTruthy();
  });
});

describe("ProgressScreen load section other states (criterion 5)", () => {
  it("shows the empty message with only S4 stored", async () => {
    const db = databases.open();
    const example = await seedLoadExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[4]);
    const { container } = renderScreen(db);
    const section = await screen.findByRole("region", { name: HEADING });
    expect(within(section).getByText(NONE)).toBeTruthy();
    expect(within(section).queryByRole("list")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows slice 1's zeros and the empty message with only S0 stored", async () => {
    const db = databases.open();
    const example = await seedLoadExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[0]);
    renderScreen(db);
    expect(
      await screen.findByText("0 in the last 4 weeks · 0.0 per week"),
    ).toBeTruthy();
    expect(
      screen.getByText("No muscle groups trained in the last 4 weeks."),
    ).toBeTruthy();
    expect(screen.getByText(NONE)).toBeTruthy();
  });

  it("shows no load heading when nothing is stored", async () => {
    renderScreen(databases.open());
    expect(await screen.findByText("No finished workouts yet.")).toBeTruthy();
    expect(screen.queryByText(HEADING)).toBeNull();
  });

  it("hides the section when every group is deleted", async () => {
    const db = databases.open();
    await seedLoadExample(db);
    await db.muscleGroups.clear();
    renderScreen(db);
    expect(await screen.findByText("No muscle groups yet.")).toBeTruthy();
    expect(screen.queryByText(HEADING)).toBeNull();
    expect(
      screen.getByRole("link", { name: "Manage muscle groups" }),
    ).toBeTruthy();
  });
});
