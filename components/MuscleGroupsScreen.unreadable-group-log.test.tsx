import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { PROGRESS_NOW, seedWorkedExample } from "@/testing/progressFixtures";
import {
  deleteButton,
  nullNamePeito,
  renderGroups,
} from "@/testing/unreadableMuscleGroupFixtures";
import NewExerciseScreen from "./NewExerciseScreen";
import ProgressScreen from "./ProgressScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-muscle-group-records criterion 6: the log. Its own file, so this
// is one app run.
const databases = testDatabaseFactory("storva-unreadable-group-log-test");
const MESSAGE = "Muscle group can't be read";

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(PROGRESS_NOW);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

const logged = () =>
  vi
    .mocked(console.warn)
    .mock.calls.map((call) => String(call[0]))
    .filter((line) => line.includes("Muscle group"));

describe("criterion 6: the log of an unreadable muscle group", () => {
  it("warns once across the three screens, with the path only", async () => {
    const db = databases.open();
    await seedWorkedExample(db);
    const peito = await nullNamePeito(db);

    const groups = await renderGroups(db);
    await deleteButton();
    groups.unmount();
    const form = render(withAppShell(<NewExerciseScreen />, { db }));
    await screen.findByRole("checkbox", { name: "Ombros" });
    form.unmount();
    render(withAppShell(<ProgressScreen />, { db }));
    await screen.findByText("Unreadable muscle groups left out: 1.");

    expect(logged()).toHaveLength(1);
    expect(JSON.parse(logged()[0])).toEqual({
      timestamp: expect.any(String),
      level: "warn",
      message: MESSAGE,
      context: { issuePaths: ["name"] },
    });
    expect(logged()[0]).not.toContain(peito.id);
  });
});
