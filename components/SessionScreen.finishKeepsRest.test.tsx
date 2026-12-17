import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exerciseSchema } from "@/lib/domain/exercise";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import {
  loadSet,
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  withEntry,
} from "@/testing/sessionFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";
import SessionScreen from "./SessionScreen";

// finish-keeps-rest-default criteria 1, 2 and 6 through the screen.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-finish-keeps-rest-test");

beforeEach(() => {
  setDeviceClock(SAME_DAY);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function seed(sessionRestSec: number) {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = withEntry(seeded.session, 0, {
    restSec: sessionRestSec,
    sets: [loadSet(12, 8), loadSet(10, 10, false), loadSet(10, 10, false)],
  });
  await db.workoutSessions.put(session);
  return { db, ...seeded, session };
}

async function finishThroughDialog(db: ReturnType<typeof databases.open>) {
  const user = userEvent.setup();
  const view = render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  await user.click(screen.getByRole("button", { name: "Finish workout" }));
  await user.click(await screen.findByRole("button", { name: "Finish" }));
  return view;
}

function summaryLines(): string[] {
  return within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((li) => li.textContent ?? "");
}

describe("Finish keeps the default rest on screen", () => {
  it("shows rest 90s in the summary for a session rest of 120 and keeps history at rest 120s (criterion 1)", async () => {
    const { db, bench, session } = await seed(120);

    const view = await finishThroughDialog(db);

    await screen.findByText("Workout saved.");
    expect(summaryLines()[0]).toBe("Bench press: 12 kg x 8 reps · rest 90s");
    expect((await db.exercises.get(bench.id))?.defaultRestSec).toBe(90);
    view.unmount();
    setSearchParams(`id=${encodeURIComponent(session.id)}`);
    render(withAppShell(<HistoryEntryScreen />, { db }));
    expect(await screen.findByText(/rest 120s/)).toBeTruthy();
  });

  it("shows rest 45s in the summary and rest 90s in history when Edit exercise saved 45 mid-session (criterion 2)", async () => {
    const { db, bench, session } = await seed(90);
    const user = userEvent.setup();
    const view = render(withAppShell(<SessionScreen />, { db }));
    await screen.findByRole("button", { name: "Finish workout" });
    await db.exercises.update(bench.id, { defaultRestSec: 45 });
    expect(screen.getByText("Rest 90s")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    await user.click(await screen.findByRole("button", { name: "Finish" }));

    await screen.findByText("Workout saved.");
    expect(summaryLines()[0]).toBe("Bench press: 12 kg x 8 reps · rest 45s");
    expect(await db.exercises.get(bench.id)).toMatchObject({
      measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
      defaultRestSec: 45,
    });
    view.unmount();
    setSearchParams(`id=${encodeURIComponent(session.id)}`);
    render(withAppShell(<HistoryEntryScreen />, { db }));
    expect(await screen.findByText(/rest 90s/)).toBeTruthy();
  });
});

describe("Finish repairs a stored rest that fails the schema (criterion 6)", () => {
  it.each([-5, 1801, 1.5])(
    "finishes without an error and shows rest 90s when the stored rest is %s",
    async (bad) => {
      const { db, bench, session } = await seed(90);
      await db.exercises.update(bench.id, { defaultRestSec: bad });

      await finishThroughDialog(db);

      await screen.findByText("Workout saved.");
      expect(
        screen.queryByText("Couldn't finish the workout. Try again."),
      ).toBeNull();
      expect(summaryLines()[0]).toBe("Bench press: 12 kg x 8 reps · rest 90s");
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      );
      const stored = await db.exercises.get(bench.id);
      expect(stored).toMatchObject({
        measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
        defaultRestSec: 90,
      });
      expect(exerciseSchema.safeParse(stored).success).toBe(true);
    },
  );
});
