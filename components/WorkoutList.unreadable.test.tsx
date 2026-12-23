import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { putRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import {
  seedDamagedLibrary,
  withoutItems,
} from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

// Feature: unreadable-workout-list, criterion 2: the list.
const DATABASE_NAME = "storva-workout-list-unreadable-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const DELETE = "Delete workout that can't be read";
const EXPLANATION =
  "storva can't read this workout, so it can't be edited or started. Nothing has been deleted.";
const ARCHIVED_AT = "2026-02-01T00:00:00.000Z";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function renderList(db: StorvaDatabase) {
  return render(withAppShell(<WorkoutList />, { db }));
}

const section = () =>
  screen.findByRole("region", { name: "Unreadable workouts" });

const paragraphs = (item: Element) =>
  Array.from(item.querySelectorAll(":scope > p"), (p) => p.textContent);

/** The h2 headings, paragraphs outside items and row links, in page order. */
function outline(container: Element): string[] {
  return Array.from(
    container.querySelectorAll("h2, p:not(li p, dialog p), a"),
    (node) => node.getAttribute("aria-label") ?? node.textContent!,
  );
}

describe("/workouts with unreadable workouts", () => {
  it("lists two items with no link above the only normal row", async () => {
    const db = databases.open();
    await seedDamagedLibrary(db);
    const { container } = renderList(db);

    const region = await section();
    const items = within(region).getAllByRole("listitem");

    expect(items.map(paragraphs)).toEqual([
      ["Unreadable workout", "Push day", EXPLANATION],
      ["Unreadable workout", EXPLANATION],
    ]);
    expect(
      within(region)
        .getAllByRole("button", { name: /can't be read/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual([`${DELETE}, 1 of 2`, `${DELETE}, 2 of 2`]);
    expect(within(region).queryByRole("link")).toBeNull();
    // The delete icon and no row icon (the closed dialog has its own).
    expect(items[0].querySelectorAll("svg:not(dialog svg)")).toHaveLength(1);
    expect(within(region).getByRole("heading", { level: 2 }).textContent).toBe(
      "Unreadable workouts",
    );
    expect(outline(container)).toEqual([
      "Unreadable workouts",
      expect.stringMatching(/^Legs/),
    ]);
  });

  it("keeps an unreadable workout with a valid archivedAt out of Archived", async () => {
    const db = databases.open();
    await db.workouts.add({
      ...(withoutItems("Push day") as object),
      archivedAt: ARCHIVED_AT,
    } as never);
    renderList(db);

    await section();

    expect(screen.queryByRole("heading", { name: "Archived" })).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says No other workouts. and numbers nothing with only Push day", async () => {
    const db = databases.open();
    await db.workouts.add(withoutItems("Push day"));
    const { container } = renderList(db);

    await section();

    expect(outline(container)).toEqual([
      "Unreadable workouts",
      "No other workouts.",
    ]);
    expect(screen.getByRole("button", { name: DELETE })).toBeTruthy();
    expect(screen.queryByText("No workouts yet.")).toBeNull();
  });

  it("says all other workouts are archived, with Archived last", async () => {
    const db = databases.open();
    await db.workouts.add({
      ...storedWorkout("Legs", [loadExercise("Squat").id]),
      archivedAt: ARCHIVED_AT,
    });
    await db.workouts.add(withoutItems("Push day"));
    const { container } = renderList(db);

    await section();

    expect(outline(container)).toEqual([
      "Unreadable workouts",
      "All your other workouts are archived.",
      "Archived",
      expect.stringMatching(/^Legs/),
    ]);
  });

  it("orders named items A-Z, then the unnamed in key order", async () => {
    const db = databases.open();
    await db.workouts.bulkAdd([
      withoutItems("a".repeat(61), "k1"),
      withoutItems("pull", "k2"),
      withoutItems("   ", "k3"),
      withoutItems("Chest", "k4"),
    ]);
    renderList(db);

    const items = within(await section()).getAllByRole("listitem");

    expect(items.map(paragraphs)).toEqual([
      ["Unreadable workout", "Chest", EXPLANATION],
      ["Unreadable workout", "pull", EXPLANATION],
      ["Unreadable workout", EXPLANATION],
      ["Unreadable workout", EXPLANATION],
    ]);
  });

  it("shows a name with markup as plain text", async () => {
    const db = databases.open();
    await db.workouts.add(withoutItems("<b>Legs</b>"));
    renderList(db);

    const region = await section();

    expect(within(region).getByText("<b>Legs</b>")).toBeTruthy();
    expect(region.querySelector("b")).toBeNull();
  });

  it("lists a valid workout really named Unreadable workout as a row", async () => {
    const db = databases.open();
    await db.workouts.add(
      storedWorkout("Unreadable workout", [loadExercise("Squat").id]),
    );
    renderList(db);

    expect(
      await screen.findByRole("link", { name: /^Unreadable workout/ }),
    ).toBeTruthy();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("follows another window damaging and repairing a workout", async () => {
    const db = databases.open();
    const legs = storedWorkout("Legs", [loadExercise("Squat").id]);
    await db.workouts.add(legs);
    renderList(db);
    await screen.findByRole("link", { name: /^Legs/ });

    await db.workouts.put(withoutItems("Legs", legs.id));
    await section();
    expect(screen.queryByRole("link")).toBeNull();

    await db.workouts.put(legs);
    await screen.findByRole("link", { name: /^Legs/ });
    await waitFor(() => expect(screen.queryByRole("region")).toBeNull());
  });

  it.each(["workouts", "exercises"])(
    "shows the failure message and no section when %s fail to load",
    async (store) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const db = databases.open();
      await seedDamagedLibrary(db);
      const getAll = spyOnStore(store, "getAll", () => true);
      const cursor = spyOnStore(store, "openCursor", () => true);

      renderList(db);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Couldn't load your workouts. Reload storva to try again.",
      );
      expect(getAll.failures + cursor.failures).toBeGreaterThan(0);
      expect(screen.queryByRole("region")).toBeNull();
    },
  );
});

describe("a workout damaged only in archivedAt (criterion 6)", () => {
  it("is under Archived, links to its edit screen and logs nothing", async () => {
    const db = databases.open();
    const squat = loadExercise("Squat");
    await db.exercises.add(squat);
    const pushDay = storedWorkout("Push day", [squat.id]);
    await db.workouts.add(pushDay);
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...pushDay,
      archivedAt: "garbage",
    });
    renderList(db);

    const heading = await screen.findByRole("heading", { name: "Archived" });
    const link = within(heading.closest("section")!).getByRole("link");

    expect(link.getAttribute("href")).toBe(`/workouts/edit?id=${pushDay.id}`);
    expect(screen.queryByText("Unreadable workouts")).toBeNull();
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe("accessibility of the unreadable section (criterion 6)", () => {
  it("passes axe with two items, with touch-target buttons", async () => {
    const db = databases.open();
    await seedDamagedLibrary(db);
    const { container } = renderList(db);
    const buttons = within(await section()).getAllByRole("button", {
      name: /can't be read/,
    });

    expect(await axe(container)).toHaveNoViolations();
    expect(buttons.map((b) => b.style.minHeight)).toEqual([
      `${sizing.touchTarget}px`,
      `${sizing.touchTarget}px`,
    ]);
  });
});
