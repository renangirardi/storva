import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import EditWorkoutScreen from "@/components/EditWorkoutScreen";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { setDeviceClock } from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";

// Shared setup for the EditWorkoutScreen archive tests. The calling test file
// must declare `vi.mock("next/navigation", ...)` itself.

export const DATABASE_NAME = "storva-edit-workout-archive-test";
const databases = testDatabaseFactory(DATABASE_NAME);
export const DB_CLOCK = new Date("2026-05-01T12:00:00.000Z");
export const NOW = new Date("2026-12-16T10:00:00.000Z");
export const ARCHIVED_NOTE =
  "This workout is archived. It doesn't appear in Home's Start list.";
let otherWindow: StorvaDatabase | undefined;

/** Opens a second connection, closed after each test. */
export function openOtherWindow(): StorvaDatabase {
  otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
  return otherWindow;
}

/** Registers the clock and clean-up hooks; call once at the top of a test file. */
export function registerArchiveScreenLifecycle() {
  beforeEach(() => setDeviceClock(NOW));
  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetNavigation();
    otherWindow?.close();
    otherWindow = undefined;
    await databases.dispose();
  });
}

export async function renderScreen({
  archived = false,
}: { archived?: boolean } = {}) {
  const db = databases.open(() => DB_CLOCK);
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  const pushDay = {
    ...storedWorkout("Push day", [bench.id]),
    ...(archived ? { archivedAt: "2026-12-15T09:00:00.000Z" } : {}),
  };
  await db.workouts.add(pushDay);
  setSearchParams(`id=${pushDay.id}`);
  const user = userEvent.setup();
  const view = render(withAppShell(<EditWorkoutScreen />, { db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { db, bench, pushDay, user, ...view };
}

export const archiveButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Archive workout" });
export const unarchiveButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Unarchive workout" });
export const deleteButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Delete workout" });
export const nameField = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
