import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import { seedDamagedLibrary } from "@/testing/unreadableWorkoutFixtures";
import EditWorkoutScreen from "./EditWorkoutScreen";
import NewWorkoutScreen from "./NewWorkoutScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-list, criterion 6: the workout forms.
const databases = testDatabaseFactory("storva-workout-form-unreadable-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function saveNew(name: string) {
  const user = userEvent.setup();
  const field = await screen.findByRole("textbox", { name: "Name" });
  await user.type(field, name);
  await user.click(screen.getByRole("button", { name: "Add exercise" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: /^Squat/ }));
  await user.click(dialog.getByRole("button", { name: "Done" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
}

describe("saving with unreadable workouts stored", () => {
  it("says the save failed when a stored name is not text", async () => {
    const db = databases.open();
    await seedDamagedLibrary(db);
    render(withAppShell(<NewWorkoutScreen />, { db }));

    await saveNew("Pull day");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the workout. Try again.",
    );
    expect(await db.workouts.count()).toBe(3);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("saves Legs with its name unchanged", async () => {
    const db = databases.open();
    const { legs } = await seedDamagedLibrary(db);
    setSearchParams(`id=${legs.id}`);
    const user = userEvent.setup();
    render(withAppShell(<EditWorkoutScreen />, { db }));
    const sets = await screen.findByRole("textbox", {
      name: "Sets for Squat",
    });
    await user.clear(sets);
    await user.type(sets, "4");

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect((await db.workouts.get(legs.id))?.items[0].plannedSets).toBe(4);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("still refuses the name of an unreadable workout", async () => {
    const db = databases.open();
    const { unnamedId } = await seedDamagedLibrary(db);
    await db.workouts.delete(unnamedId);
    render(withAppShell(<NewWorkoutScreen />, { db }));

    await saveNew("Push day");

    await screen.findByText("A workout with this name already exists.");
    expect(await db.workouts.count()).toBe(2);
  });
});
