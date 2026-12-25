import {
  act,
  configure,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startWorkoutSession } from "@/lib/db/startWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  button,
  DELETE_UNREADABLE as DELETE,
  findButton,
  h2,
  headings,
  openDialog,
  renderHome,
} from "@/testing/homeScreen";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  addRawSessions,
  SAME_DAY,
  sessionOf,
  setDeviceClock,
  STARTED_AT,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import { seedDamagedLibrary } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import WorkoutList from "./WorkoutList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Under heavy load Home takes over 1 s to show what these tests wait for. The
// test limit rises too, so that a wait that runs out is the one reported.
configure({ asyncUtilTimeout: 4000 });
vi.setConfig({ testTimeout: 10_000 });

// Feature: unreadable-workout-start, criterion 3 with a session in progress,
// and scope item 4's focus after a discard with the section on screen.
const DATABASE_NAME = "storva-home-in-progress-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const IN_PROGRESS = "This workout is in progress. Finish or discard it first.";
const DISCARD = "Discard workout";
const DISCARD_UNREADABLE = "Discard workout that can't be read";
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

type Kind = "readable" | "unreadable";

/** Criterion 1's first state, with sessions of the damaged `Push day`. */
async function setup(...kinds: Kind[]) {
  const db = databases.open();
  const seeded = await seedDamagedLibrary(db);
  const pushDay = storedWorkout("Push day", [seeded.squat.id], {
    id: seeded.pushDayId,
  });
  for (const kind of kinds) {
    await addRawSessions(
      db,
      kind === "readable"
        ? { ...sessionOf(pushDay, [seeded.squat]) }
        : unreadableRecord({ workoutId: seeded.pushDayId }),
    );
  }
  return { db, ...seeded };
}

const first = () => button(`${DELETE}, 1 of 2`);

async function renderBlocked(db: StorvaDatabase) {
  const view = renderHome(db);
  await view.user.click(await findButton(`${DELETE}, 1 of 2`));
  await screen.findByText(IN_PROGRESS);
  return view;
}

async function discard(user: ReturnType<typeof userEvent.setup>, name: string) {
  await openDialog(user, await findButton(name));
  await user.click(button("Discard"));
}

const nameOfDiscard = (kind: Kind) =>
  kind === "readable" ? DISCARD : DISCARD_UNREADABLE;

describe("deleting a workout in progress on Home (criterion 3)", () => {
  it.each<Kind>(["readable", "unreadable"])(
    "opens no dialog and deletes nothing while its session is %s",
    async (kind) => {
      const { db } = await setup(kind);

      await renderBlocked(db);
      await act(async () => {});

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(first());
      expect(await db.workouts.count()).toBe(3);
    },
  );

  it.each<Kind>(["readable", "unreadable"])(
    "after its %s session is discarded, clears the message, focuses Start a workout and deletes",
    async (kind) => {
      const { db, pushDayId } = await setup(kind);
      const { user } = await renderBlocked(db);

      await discard(user, nameOfDiscard(kind));

      await waitFor(() =>
        expect(document.activeElement).toBe(h2("Start a workout")),
      );
      expect(screen.queryByText(IN_PROGRESS)).toBeNull();
      expect(headings()).toEqual(["Unreadable workouts", "Start a workout"]);
      await openDialog(user, first());
      await user.click(button("Delete"));
      await findButton(DELETE);
      expect(await db.workouts.get(pushDayId)).toBeUndefined();
    },
  );

  it.each<[Kind, Kind]>([
    ["readable", "unreadable"],
    ["unreadable", "readable"],
  ])(
    "keeps the message and focuses the session left when the %s of two is discarded",
    async (discarded, left) => {
      const { db } = await setup("readable", "unreadable");
      const { user } = await renderBlocked(db);

      await discard(user, nameOfDiscard(discarded));

      await waitFor(() =>
        expect(document.activeElement).toBe(h2("Workout in progress")),
      );
      expect(button(nameOfDiscard(left))).toBeTruthy();
      expect(screen.getByText(IN_PROGRESS)).toBeTruthy();
      expect(headings()).toContain("Unreadable workouts");
    },
  );

  it("does not bring the message back with a later session", async () => {
    const { db, legs } = await setup("readable");
    const { user } = await renderBlocked(db);
    await discard(user, DISCARD);
    await findButton("Start, Legs");
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await act(() => startWorkoutSession(otherWindow!, legs.id, STARTED_AT));

    await screen.findByRole("heading", { name: "Workout in progress" });
    expect(screen.queryByText(IN_PROGRESS)).toBeNull();
  });

  it("keeps the message on /workouts after the session ends", async () => {
    const { db, squat } = await setup("readable");
    const user = userEvent.setup();
    render(withAppShell(<WorkoutList />, { db }));
    await user.click(await findButton(`${DELETE}, 1 of 2`));
    await screen.findByText(IN_PROGRESS);

    await act(() => db.workoutSessions.clear());
    // A later live update shows the list has caught up.
    await db.workouts.add(storedWorkout("Arms", [squat.id]));
    await screen.findByRole("link", { name: /^Arms/ });

    expect(screen.getByText(IN_PROGRESS)).toBeTruthy();
  });
});
