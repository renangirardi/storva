import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { PROGRESS_NOW, seedWorkedExample } from "@/testing/progressFixtures";
import {
  damageGroup,
  nullNamePeito,
} from "@/testing/unreadableMuscleGroupFixtures";
import ProgressScreen from "./ProgressScreen";

// unreadable-muscle-group-records criterion 6: /progress.
const databases = testDatabaseFactory("storva-progress-unreadable-groups");
const LEFT_OUT = (n: number) => `Unreadable muscle groups left out: ${n}.`;
const NOT_COUNTED = (n: number) =>
  `Exercises not counted toward any muscle group: ${n} ` +
  "(no muscle groups, or deleted).";
const SKIPPED = "Unreadable workout records skipped: 1.";

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(PROGRESS_NOW);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function worked() {
  const db = databases.open();
  await seedWorkedExample(db);
  return db;
}

function renderScreen(db: StorvaDatabase) {
  return render(withAppShell(<ProgressScreen />, { db }));
}

const rows = (region: string) =>
  within(screen.getByRole("region", { name: region }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);

describe("criterion 6: the worked example with null-name Peito", () => {
  it("leaves Peito out of both sections and says so", async () => {
    const db = await worked();
    await nullNamePeito(db);
    const { container } = renderScreen(db);

    expect(
      await screen.findByText("5 in the last 4 weeks · 1.3 per week"),
    ).toBeTruthy();
    expect(rows("By muscle group")).toEqual([
      "Tríceps3 in the last 4 weeks · 0.8 per week",
      "Glúteos2 in the last 4 weeks · 0.5 per week",
      "Quadríceps2 in the last 4 weeks · 0.5 per week",
    ]);
    expect(rows("Load increase by muscle group")).toEqual([
      "Glúteos0% in the last 12 weeks · 1 exercise",
      "Quadríceps0% in the last 12 weeks · 1 exercise",
      "Tríceps0% in the last 12 weeks · 1 exercise",
    ]);
    // Each note in this order: not counted, groups after both sections, records.
    expect(screen.getByText(NOT_COUNTED(3))).toBeTruthy();
    const load = screen.getByRole("region", {
      name: "Load increase by muscle group",
    });
    const note = screen.getByText(LEFT_OUT(1));
    expect(
      load.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(note.nextSibling?.textContent).toBe(SKIPPED);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("the left-out note", () => {
  it("is absent when every group can be read", async () => {
    renderScreen(await worked());

    await screen.findByText(SKIPPED);

    expect(screen.queryByText(/muscle groups left out/)).toBeNull();
  });

  it("counts every unreadable group, linked to an exercise or not", async () => {
    const db = await worked();
    await nullNamePeito(db);
    await damageGroup(db, "Ombros", { updatedAt: "no" });
    renderScreen(db);

    expect(await screen.findByText(LEFT_OUT(2))).toBeTruthy();
  });

  it("is absent with no finished workouts", async () => {
    const db = databases.open();
    await db.open();
    await nullNamePeito(db);
    renderScreen(db);

    await screen.findByText("No finished workouts yet.");

    expect(screen.queryByText(/muscle groups left out/)).toBeNull();
  });

  it("shows with No muscle groups yet. when all are unreadable", async () => {
    const db = await worked();
    await db.muscleGroups.toCollection().modify({ createdAt: "no" });
    renderScreen(db);

    expect(await screen.findByText(LEFT_OUT(11))).toBeTruthy();
    expect(screen.getByText("No muscle groups yet.")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Manage muscle groups" })
        .getAttribute("href"),
    ).toBe("/settings/muscle-groups");
  });
});
