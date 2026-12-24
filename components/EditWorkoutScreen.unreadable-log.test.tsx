import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  renderWorkoutEditScreen,
  unreadableWorkoutState,
} from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import WorkoutList from "./WorkoutList";
import {
  noItems,
  seedPlan,
  writeElsewhere,
  writeUnseen,
} from "@/testing/unreadableWorkoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-editing, criterion 6: the log. Each test uses its
// own workout id, since a record is logged once per app run.
const databases = testDatabaseFactory(
  "storva-edit-unreadable-workout-log-test",
);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

const warnLines = () =>
  vi.mocked(console.warn).mock.calls.map((call) => String(call[0]));

function expectOneWarnWithout(...hidden: string[]) {
  expect(warnLines()).toHaveLength(1);
  expect(JSON.parse(warnLines()[0])).toEqual({
    timestamp: expect.any(String),
    level: "warn",
    message: "Workout can't be read",
    context: { issuePaths: ["items"] },
  });
  for (const text of hidden) {
    expect(warnLines()[0]).not.toContain(text);
  }
  expect(console.error).not.toHaveBeenCalled();
}

async function seed() {
  const db = databases.open();
  return { db, ...(await seedPlan(db)) };
}

const click = (
  view: ReturnType<typeof renderWorkoutEditScreen>,
  name: string,
) => view.user.click(screen.getByRole("button", { name }));

describe("the log of an unreadable workout", () => {
  it("writes one warn over the edit screen and /workouts, without name or id", async () => {
    const { db, pushDay } = await seed();
    await writeElsewhere(db, noItems(pushDay));
    const edit = renderWorkoutEditScreen(db, `id=${pushDay.id}`);
    await unreadableWorkoutState();
    edit.unmount();

    render(withAppShell(<WorkoutList />, { db }));
    await screen.findByText("Unreadable workouts");

    expectOneWarnWithout("Push day", pushDay.id);
  });

  it.each(["Save", "Archive workout"])(
    "writes one warn and no error for a refused %s",
    async (button) => {
      const { db, pushDay } = await seed();
      const view = renderWorkoutEditScreen(db, `id=${pushDay.id}`);
      await screen.findByRole("textbox", { name: "Name" });
      await writeUnseen(db, noItems(pushDay));

      await click(view, button);
      await unreadableWorkoutState();

      expectOneWarnWithout("Push day", pushDay.id);
    },
  );

  it("adds nothing for a refused archive after the screen already logged it", async () => {
    const { db, pushDay } = await seed();
    const first = renderWorkoutEditScreen(db, `id=${pushDay.id}`);
    await screen.findByRole("textbox", { name: "Name" });
    await writeUnseen(db, noItems(pushDay));
    await click(first, "Archive workout");
    await unreadableWorkoutState();
    first.unmount();

    // Repaired, opened again, damaged again and refused once more.
    await writeElsewhere(db, pushDay);
    const again = renderWorkoutEditScreen(db, `id=${pushDay.id}`);
    await screen.findByRole("textbox", { name: "Name" });
    await writeUnseen(db, noItems(pushDay));
    await click(again, "Save");
    await unreadableWorkoutState();

    expectOneWarnWithout("Push day", pushDay.id);
  });
});
