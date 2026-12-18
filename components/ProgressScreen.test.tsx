import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { PROGRESS_NOW, seedWorkedExample } from "@/testing/progressFixtures";
import ProgressScreen from "./ProgressScreen";

const databases = testDatabaseFactory("storva-progress-screen-test");
const NO_FINISHED = "No finished workouts yet.";
const NONE_TRAINED = "No muscle groups trained in the last 4 weeks.";
const NOT_COUNTED = (n: number) =>
  `Exercises not counted toward any muscle group: ${n} (no muscle groups, or deleted).`;
const UNREADABLE = "Unreadable workout records skipped: 1.";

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

describe("ProgressScreen with data (progress-dashboard criterion 4)", () => {
  it("shows the overall figures, ordered rows and both notes", async () => {
    const db = databases.open();
    await seedWorkedExample(db);
    const { container } = renderScreen(db);

    expect(
      await screen.findByText("5 in the last 4 weeks · 1.3 per week"),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent),
    ).toEqual([
      "All workouts",
      "By muscle group",
      "Load increase by muscle group",
    ]);
    const groups = screen.getByRole("region", { name: "By muscle group" });
    const rows = within(groups).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Peito3 in the last 4 weeks · 0.8 per week",
      "Tríceps3 in the last 4 weeks · 0.8 per week",
      "Glúteos2 in the last 4 weeks · 0.5 per week",
      "Quadríceps2 in the last 4 weeks · 0.5 per week",
    ]);
    expect(screen.queryByText("Ombros")).toBeNull();
    expect(screen.getByText(NOT_COUNTED(2))).toBeTruthy();
    expect(screen.getByText(UNREADABLE)).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows neither note without Plank, Row and the unreadable record", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.exercises.delete(example.plank.id);
    await db
      .table(db.workoutSessions.name)
      .delete(example.unreadable.id as string);
    await db.workoutSessions.delete(example.finished[0].id);
    await db.workoutSessions.delete(example.finished[2].id);
    renderScreen(db);

    expect(
      await screen.findByText("3 in the last 4 weeks · 0.8 per week"),
    ).toBeTruthy();
    expect(screen.queryByText(/not counted/)).toBeNull();
    expect(screen.queryByText(/Unreadable/)).toBeNull();
  });
});

describe("ProgressScreen other states (progress-dashboard criterion 5)", () => {
  it("says loading before the read resolves", () => {
    renderScreen(databases.open());
    expect(screen.getByText("Loading...")).toBeTruthy();
  });

  it("alerts when the read fails", async () => {
    const db = databases.open();
    await db.open();
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(new Error("boom"));
    renderScreen(db);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "Couldn't load your progress. Reload storva to try again.",
    );
  });

  it("says nothing finished yet, with no heading, when nothing is stored", async () => {
    const { container } = renderScreen(databases.open());
    expect(await screen.findByText(NO_FINISHED)).toBeTruthy();
    expect(screen.queryAllByRole("heading")).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("adds the unreadable note when only the unreadable record is stored", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.workoutSessions.clear();
    await db.table(db.workoutSessions.name).add(example.unreadable);
    renderScreen(db);
    expect(await screen.findByText(NO_FINISHED)).toBeTruthy();
    expect(screen.getByText(UNREADABLE)).toBeTruthy();
  });

  it("shows zeros and the all-at-0 message with only the outside session", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[5]);
    const { container } = renderScreen(db);
    expect(
      await screen.findByText("0 in the last 4 weeks · 0.0 per week"),
    ).toBeTruthy();
    expect(screen.getByText(NONE_TRAINED)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows the all-at-0 message and the note when the exercise is unlinked", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[0]);
    await db.exercises.update(example.bench.id, { muscleGroupIds: [] });
    renderScreen(db);
    expect(
      await screen.findByText("1 in the last 4 weeks · 0.3 per week"),
    ).toBeTruthy();
    expect(screen.getByText(NONE_TRAINED)).toBeTruthy();
    expect(screen.getByText(NOT_COUNTED(2))).toBeTruthy();
  });

  it("offers Manage muscle groups when no group exists", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.workoutSessions.clear();
    await db.workoutSessions.add(example.finished[0]);
    await db.muscleGroups.clear();
    const { container } = renderScreen(db);
    expect(
      await screen.findByText("1 in the last 4 weeks · 0.3 per week"),
    ).toBeTruthy();
    expect(screen.getByText("No muscle groups yet.")).toBeTruthy();
    expect(screen.queryByText(NONE_TRAINED)).toBeNull();
    const link = screen.getByRole("link", { name: "Manage muscle groups" });
    expect(link.getAttribute("href")).toBe("/settings/muscle-groups");
    expect(parseFloat(link.style.minHeight)).toBeGreaterThanOrEqual(
      sizing.touchTarget,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows group names as text, not markup", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    const [peito] = await db.muscleGroups.toArray();
    await db.muscleGroups.update(peito.id, { name: "<b>Chest</b>" });
    await db.exercises.update(example.bench.id, { muscleGroupIds: [peito.id] });
    renderScreen(db);
    expect(await screen.findAllByText("<b>Chest</b>")).toHaveLength(2);
  });
});
