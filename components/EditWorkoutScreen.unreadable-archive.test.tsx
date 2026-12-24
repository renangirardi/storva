import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  renderWorkoutEditScreen,
  unreadableWorkoutState,
} from "@/testing/editWorkoutUnreadableHarness";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  noItems,
  seedPlan,
  writeElsewhere,
  writeUnseen,
} from "@/testing/unreadableWorkoutFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-editing, criterion 4: archive and unarchive.
const databases = testDatabaseFactory(
  "storva-edit-unreadable-workout-archive-test",
);
const ARCHIVED_AT = "2026-02-01T00:00:00.000Z";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function editPushDay(change: object = {}) {
  const db = databases.open();
  const plan = await seedPlan(db);
  const pushDay = { ...plan.pushDay, ...change };
  await writeElsewhere(db, pushDay);
  const view = renderWorkoutEditScreen(db, `id=${pushDay.id}`);
  await screen.findByRole("textbox", { name: "Name" });
  const stored = () => db.workouts.get(pushDay.id);
  return { db, ...plan, pushDay, stored, ...view };
}

describe("archiving when the damage has not reached this window", () => {
  it.each([
    ["Archive workout", {}],
    ["Unarchive workout", { archivedAt: ARCHIVED_AT }],
  ])(
    "%s writes nothing and shows the unreadable state, focused, with no alert",
    async (button, change) => {
      const view = await editPushDay(change);
      const record = noItems(view.pushDay);
      await writeUnseen(view.db, record);
      const store = spyOnStore("workouts", "put");

      await view.user.click(screen.getByRole("button", { name: button }));
      const label = await unreadableWorkoutState();

      await waitFor(() => expect(document.activeElement).toBe(label));
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(store.calls).toBe(0);
      expect(await view.stored()).toEqual(record);
      expect(routerPush).not.toHaveBeenCalled();
    },
  );

  it("is followed by the form once the record is repaired", async () => {
    const view = await editPushDay();
    await writeUnseen(view.db, noItems(view.pushDay));
    await view.user.click(
      screen.getByRole("button", { name: "Archive workout" }),
    );
    await unreadableWorkoutState();

    await writeElsewhere(view.db, view.pushDay);

    await screen.findByRole("textbox", { name: "Name" });
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });
});

describe("archiving that is not refused", () => {
  it("still removes a damaged archivedAt with Unarchive workout", async () => {
    const view = await editPushDay({ archivedAt: "garbage" });

    await view.user.click(
      screen.getByRole("button", { name: "Unarchive workout" }),
    );

    await screen.findByRole("button", { name: "Archive workout" });
    expect(await view.stored()).not.toHaveProperty("archivedAt");
    expect(screen.queryByText("Unreadable workout")).toBeNull();
  });

  it.each([
    ["archive", "Archive workout", {}],
    ["unarchive", "Unarchive workout", { archivedAt: ARCHIVED_AT }],
  ])(
    "says it couldn't %s on a database failure, not that it is damaged",
    async (verb, button, change) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const view = await editPushDay(change);
      const store = spyOnStore("workouts", "get", () => true);

      await view.user.click(screen.getByRole("button", { name: button }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        `Couldn't ${verb} the workout. Try again.`,
      );
      await act(async () => {});
      expect(store.failures).toBeGreaterThan(0);
      expect(screen.queryByText("Unreadable workout")).toBeNull();
    },
  );
});
