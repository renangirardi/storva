import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { putRawRecord } from "@/testing/rawIndexedDb";
import {
  SAME_DAY,
  seedPushDay,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import StartWorkoutSection from "./StartWorkoutSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature Brief docs/features/workout-archive.md, criterion 3 (Home).

const DATABASE_NAME = "storva-start-section-archive-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const ARCHIVED_AT = "2026-12-16T10:00:00.000Z";
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => setDeviceClock(SAME_DAY));

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

/** Push day (archived or not) and an active Leg day, both on Home. */
async function renderHome({ pushArchived }: { pushArchived: boolean }) {
  const db = databases.open();
  const { bench, running, workout } = await seedPushDay(db);
  const legDay = storedWorkout("Leg day", [running.id]);
  await db.workouts.add(legDay);
  if (pushArchived) {
    await db.workouts.update(workout.id, { archivedAt: ARCHIVED_AT });
  }
  const user = userEvent.setup();
  const view = render(<StartWorkoutSection db={db} />);
  return { db, bench, pushDay: workout, legDay, user, ...view };
}

function rowNames(): string[] {
  const region = screen.getByRole("region", { name: "Start a workout" });
  return within(region)
    .queryAllByRole("listitem")
    .map((row) => row.querySelectorAll("span")[0].textContent ?? "");
}

describe("StartWorkoutSection archived workouts (workout-archive criterion 3)", () => {
  it("lists only active workouts and has no Start button for an archived one", async () => {
    await renderHome({ pushArchived: true });

    await screen.findByRole("button", { name: "Start, Leg day" });
    expect(rowNames()).toEqual(["Leg day"]);
    expect(
      screen.queryByRole("button", { name: "Start, Push day" }),
    ).toBeNull();
  });

  it("keeps the rows of active workouts unchanged: exercise count and Start label", async () => {
    await renderHome({ pushArchived: true });

    const row = (await screen.findAllByRole("listitem"))[0];
    expect(row.querySelectorAll("span")[1].textContent).toBe("1 exercise");
    expect(within(row).getByRole("button").textContent).toBe("Start");
  });

  it("lists both, A-Z, when nothing is archived", async () => {
    await renderHome({ pushArchived: false });

    await screen.findByRole("button", { name: "Start, Push day" });
    expect(rowNames()).toEqual(["Leg day", "Push day"]);
  });

  it("brings the row back with no reload when another window unarchives the workout", async () => {
    const { pushDay } = await renderHome({ pushArchived: true });
    await screen.findByRole("button", { name: "Start, Leg day" });
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await otherWindow.workouts.update(pushDay.id, { archivedAt: undefined });

    expect(
      await screen.findByRole("button", { name: "Start, Push day" }),
    ).toBeTruthy();
    expect(rowNames()).toEqual(["Leg day", "Push day"]);
  });

  it("removes the row with no reload when another window archives the workout", async () => {
    const { pushDay } = await renderHome({ pushArchived: false });
    await screen.findByRole("button", { name: "Start, Push day" });
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await otherWindow.workouts.update(pushDay.id, { archivedAt: ARCHIVED_AT });

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Start, Push day" }),
      ).toBeNull(),
    );
    expect(rowNames()).toEqual(["Leg day"]);
  });

  it("still starts a workout whose Start tap lands before the archive update arrives", async () => {
    const { db, pushDay, user } = await renderHome({ pushArchived: false });
    const start = await screen.findByRole("button", {
      name: "Start, Push day",
    });
    // A raw write bypasses change tracking: the row is still shown (stale).
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...pushDay,
      archivedAt: ARCHIVED_AT,
    });

    await user.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it("shows All your workouts are archived. and a Workouts link, with no Start button, when all are archived", async () => {
    const { db, legDay } = await renderHome({ pushArchived: true });
    await db.workouts.update(legDay.id, { archivedAt: ARCHIVED_AT });

    expect(
      await screen.findByText("All your workouts are archived."),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Workouts" }).getAttribute("href"),
    ).toBe("/workouts");
    expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "New workout" })).toBeNull();
  });

  it("still shows No workouts yet. and New workout with no workouts at all", async () => {
    const db = databases.open();
    render(<StartWorkoutSection db={db} />);

    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "New workout" }).getAttribute("href"),
    ).toBe("/workouts/new");
    expect(screen.queryByText("All your workouts are archived.")).toBeNull();
  });

  it("treats a malformed stored archivedAt as archived", async () => {
    const { db, pushDay } = await renderHome({ pushArchived: false });
    await screen.findByRole("button", { name: "Start, Push day" });
    await db.workouts.update(pushDay.id, { archivedAt: "garbage" });

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Start, Push day" }),
      ).toBeNull(),
    );
  });

  it("has no detectable accessibility violations in the all-archived state", async () => {
    const { db, legDay, container } = await renderHome({ pushArchived: true });
    await db.workouts.update(legDay.id, { archivedAt: ARCHIVED_AT });
    await screen.findByText("All your workouts are archived.");

    expect(await axe(container)).toHaveNoViolations();
  });
});
