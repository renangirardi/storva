import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { colors } from "@/styles/tokens";
import { expectRowIcon } from "@/testing/actionIcon";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

// Feature Brief docs/features/workout-archive.md, criterion 4 (`/workouts`).

const DATABASE_NAME = "storva-workout-list-archive-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const ARCHIVED_AT = "2026-12-16T10:00:00.000Z";
let otherWindow: StorvaDatabase | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function seed(archived: { push: boolean; leg: boolean }) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  const pushDay = storedWorkout("Push day", [bench.id]);
  const legDay = storedWorkout("Leg day", [bench.id]);
  await db.workouts.bulkAdd([
    archived.push ? { ...pushDay, archivedAt: ARCHIVED_AT } : pushDay,
    archived.leg ? { ...legDay, archivedAt: ARCHIVED_AT } : legDay,
  ]);
  return { db, bench, pushDay, legDay };
}

function names(list: HTMLElement): string[] {
  return within(list)
    .getAllByRole("link")
    .map((link) => link.querySelectorAll("span")[0].textContent ?? "");
}

describe("WorkoutList Archived section (workout-archive criterion 4)", () => {
  it("lists active workouts on top and an Archived h2 followed by the archived ones", async () => {
    const { db, pushDay } = await seed({ push: true, leg: false });

    render(withAppShell(<WorkoutList />, { db }));

    const heading = await screen.findByRole("heading", {
      level: 2,
      name: "Archived",
    });
    const lists = screen.getAllByRole("list");
    expect(lists).toHaveLength(2);
    expect(names(lists[0])).toEqual(["Leg day"]);
    expect(names(lists[1])).toEqual(["Push day"]);
    expect(
      Boolean(
        lists[0].compareDocumentPosition(heading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        heading.compareDocumentPosition(lists[1]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      within(lists[1])
        .getByRole("link", { name: /^Push day/ })
        .getAttribute("href"),
    ).toBe(`/workouts/edit?id=${pushDay.id}`);
  });

  it("labels the Archived region by its heading", async () => {
    const { db } = await seed({ push: true, leg: false });

    render(withAppShell(<WorkoutList />, { db }));

    const region = await screen.findByRole("region", { name: "Archived" });
    expect(within(region).getAllByRole("link")).toHaveLength(1);
  });

  it("shows no Archived heading and one list when nothing is archived", async () => {
    const { db } = await seed({ push: false, leg: false });

    render(withAppShell(<WorkoutList />, { db }));

    await screen.findByRole("list");
    expect(screen.queryByRole("heading", { name: "Archived" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Archived" })).toBeNull();
    expect(screen.getAllByRole("list")).toHaveLength(1);
    expect(screen.queryByText("All your workouts are archived.")).toBeNull();
  });

  it("says All your workouts are archived. on top and lists both under Archived when all are archived", async () => {
    const { db } = await seed({ push: true, leg: true });

    render(withAppShell(<WorkoutList />, { db }));

    expect(
      await screen.findByText("All your workouts are archived."),
    ).toBeTruthy();
    const lists = screen.getAllByRole("list");
    expect(lists).toHaveLength(1);
    expect(names(lists[0])).toEqual(["Leg day", "Push day"]);
    expect(screen.getByRole("heading", { name: "Archived" })).toBeTruthy();
    expect(screen.queryByText("No workouts yet.")).toBeNull();
  });

  it("keeps A-Z order inside the Archived list", async () => {
    const { db, bench } = await seed({ push: true, leg: true });
    await db.workouts.add({
      ...storedWorkout("arms", [bench.id]),
      archivedAt: ARCHIVED_AT,
    });

    render(withAppShell(<WorkoutList />, { db }));

    const [list] = await screen.findAllByRole("list");
    expect(names(list)).toEqual(["arms", "Leg day", "Push day"]);
  });

  it("gives archived rows the same icon and summary as active rows", async () => {
    const { db } = await seed({ push: true, leg: false });

    render(withAppShell(<WorkoutList />, { db }));

    const link = await screen.findByRole("link", { name: /^Push day/ });
    expectRowIcon(
      link,
      link.querySelectorAll("span")[0] as HTMLElement,
      "lucide-clipboard-list",
      colors.accentWorkouts,
    );
    expect(link.querySelectorAll("span")[1].textContent).toBe("1 exercise");
  });

  it("moves a workout between the sections with no reload when another window archives and unarchives it", async () => {
    const { db, pushDay } = await seed({ push: false, leg: false });
    render(withAppShell(<WorkoutList />, { db }));
    await screen.findByRole("list");
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await otherWindow.workouts.update(pushDay.id, { archivedAt: ARCHIVED_AT });
    const region = await screen.findByRole("region", { name: "Archived" });
    expect(names(within(region).getByRole("list"))).toEqual(["Push day"]);

    await otherWindow.workouts.update(pushDay.id, { archivedAt: undefined });
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Archived" })).toBeNull(),
    );
    expect(names(screen.getByRole("list"))).toEqual(["Leg day", "Push day"]);
  });

  it("lists a malformed stored archivedAt under Archived", async () => {
    const { db, pushDay } = await seed({ push: false, leg: false });
    await db.workouts.update(pushDay.id, { archivedAt: "garbage" });

    render(withAppShell(<WorkoutList />, { db }));

    const region = await screen.findByRole("region", { name: "Archived" });
    expect(names(within(region).getByRole("list"))).toEqual(["Push day"]);
  });

  it("shows 100 archived rows under Archived and the empty-active message", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    await db.workouts.bulkAdd(
      Array.from({ length: 100 }, (_, index) => ({
        ...storedWorkout(`Workout ${String(index).padStart(3, "0")}`, [
          bench.id,
        ]),
        archivedAt: ARCHIVED_AT,
      })),
    );

    render(withAppShell(<WorkoutList />, { db }));

    expect(
      await screen.findByText("All your workouts are archived."),
    ).toBeTruthy();
    const region = screen.getByRole("region", { name: "Archived" });
    expect(within(region).getAllByRole("link")).toHaveLength(100);
  });

  it("has no detectable accessibility violations with both sections shown", async () => {
    const { db } = await seed({ push: true, leg: false });
    const { container } = render(withAppShell(<WorkoutList />, { db }));
    await screen.findByRole("heading", { name: "Archived" });

    expect(await axe(container)).toHaveNoViolations();
  });
});
