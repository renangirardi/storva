import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedLoadExample } from "@/testing/loadIncreaseFixtures";
import { PROGRESS_NOW, workedExample } from "@/testing/progressFixtures";
import ProgressScreen from "./ProgressScreen";

const databases = testDatabaseFactory("storva-progress-loadnotes-test");

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(PROGRESS_NOW);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("ProgressScreen load section position (criterion 4)", () => {
  it("puts the unreadable note after the load section", async () => {
    const db = databases.open();
    await seedLoadExample(db);
    const { unreadable } = await workedExample(db);
    await db.table(db.workoutSessions.name).add(unreadable);
    render(withAppShell(<ProgressScreen />, { db }));
    const note = await screen.findByText(
      "Unreadable workout records skipped: 1.",
    );
    const heading = screen.getByRole("heading", {
      name: "Load increase by muscle group",
    });
    expect(
      heading.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
