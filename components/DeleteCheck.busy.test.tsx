import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findExerciseDeleteBlockers } from "@/lib/db/findExerciseDeleteBlockers";
import { isWorkoutInProgress } from "@/lib/db/isWorkoutInProgress";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  describeDeleteBlockers,
  describeUnreadableDeleteBlockers,
} from "@/lib/domain/exerciseDeleteBlockers";
import {
  loadExercise,
  testDatabaseFactory,
  workoutRecord,
  fixtureId,
} from "@/testing/exerciseFixtures";
import {
  activateAgain,
  deferred,
  expectAvailable,
  expectBusyWithFocus,
  twoFrames,
} from "@/testing/heldAction";
import { holdStore, releaseHeldStores } from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout, workoutSessionRecord } from "@/testing/workoutFixtures";
import DeleteExerciseSection from "./DeleteExerciseSection";
import DeleteWorkoutSection from "./DeleteWorkoutSection";
import UnreadableExerciseItem from "./UnreadableExerciseItem";
import UnreadableWorkoutItem from "./UnreadableWorkoutItem";

// Counting spies only: the checks are the real ones, held at the store.
vi.mock("@/lib/db/isWorkoutInProgress", { spy: true });
vi.mock("@/lib/db/findExerciseDeleteBlockers", { spy: true });

// focus-on-unavailable-controls, criterion 3 (and, for a blocked unreadable
// workout, criterion 5's permanent test).

const databases = testDatabaseFactory("storva-delete-check-busy-test");

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await databases.dispose();
});

const noop = () => {};
const IN_PROGRESS = "This workout is in progress. Finish or discard it first.";
const BLOCKED_BY_PUSH_DAY = {
  workoutNames: ["Push day"],
  inProgressSession: false,
};

interface CheckCase {
  component: string;
  /** Seeds the record, blocked or free to delete, and returns the element. */
  setUp: (db: StorvaDatabase, blocked: boolean) => Promise<ReactNode>;
  label: string;
  check: (...args: never[]) => unknown;
  store: "workouts" | "workout_sessions";
  blockedMessage: string;
  failedMessage: string;
}

async function session(db: StorvaDatabase, workoutId: string) {
  await db
    .table("workout_sessions")
    .add(workoutSessionRecord(fixtureId(), "in-progress", workoutId));
}

async function usedBy(db: StorvaDatabase, exerciseId: string) {
  await db.workouts.add(workoutRecord(fixtureId(), "Push day", [exerciseId]));
}

const workoutCases = {
  store: "workout_sessions" as const,
  check: isWorkoutInProgress,
  blockedMessage: IN_PROGRESS,
  failedMessage: "Couldn't delete the workout. Try again.",
};

const exerciseCases = {
  store: "workouts" as const,
  check: findExerciseDeleteBlockers,
  failedMessage: "Couldn't delete the exercise. Try again.",
  label: "Delete exercise",
};

const CHECKS: CheckCase[] = [
  {
    ...workoutCases,
    component: "DeleteWorkoutSection",
    label: "Delete workout",
    setUp: async (db, blocked) => {
      const workout = storedWorkout("Push day", []);
      await db.table("workouts").add(workout);
      if (blocked) await session(db, workout.id);
      return (
        <DeleteWorkoutSection
          db={db}
          workout={workout}
          onDeleted={noop}
          onNotFound={noop}
        />
      );
    },
  },
  {
    ...workoutCases,
    component: "UnreadableWorkoutItem",
    label: "Delete workout that can't be read",
    setUp: async (db, blocked) => {
      const record = withoutItems("Push day") as { id: string };
      await db.workouts.add(record as never);
      if (blocked) await session(db, record.id);
      return (
        <UnreadableWorkoutItem
          as="div"
          db={db}
          workout={{ key: record.id, name: undefined }}
          deleteLabel="Delete workout that can't be read"
          onGone={noop}
        />
      );
    },
  },
  {
    ...exerciseCases,
    component: "DeleteExerciseSection",
    blockedMessage: describeDeleteBlockers(BLOCKED_BY_PUSH_DAY).join(""),
    setUp: async (db, blocked) => {
      const bench = loadExercise("Bench press");
      await db.exercises.add(bench);
      if (blocked) await usedBy(db, bench.id);
      return (
        <DeleteExerciseSection db={db} exercise={bench} onDeleted={noop} />
      );
    },
  },
  {
    ...exerciseCases,
    component: "UnreadableExerciseItem",
    blockedMessage:
      describeUnreadableDeleteBlockers(BLOCKED_BY_PUSH_DAY).join(""),
    setUp: async (db, blocked) => {
      const bench = loadExercise("Bench press");
      await addRawExercises(db, withNullMeasurement(bench));
      if (blocked) await usedBy(db, bench.id);
      return (
        <UnreadableExerciseItem
          as="div"
          db={db}
          exercise={{ key: bench.id, name: undefined }}
          deleteLabel="Delete exercise"
          onGone={noop}
        />
      );
    },
  },
];

/** The Delete button pressed and its check held. */
async function held(checkCase: CheckCase, blocked: boolean) {
  const db = databases.open();
  const ui = await checkCase.setUp(db, blocked);
  const user = userEvent.setup();
  render(ui);
  const button = () => screen.getByRole("button", { name: checkCase.label });
  const lock = await holdStore(db.name, checkCase.store);
  await user.click(button());
  await twoFrames();
  return { user, button, lock };
}

describe.each(CHECKS)("$component: the Delete button's check", (checkCase) => {
  it("keeps focus and is aria-disabled while the check is held", async () => {
    const { button } = await held(checkCase, false);

    expectBusyWithFocus(button());
  });

  it("starts no second check for a click, Enter or Space", async () => {
    const { user, button } = await held(checkCase, false);
    expectBusyWithFocus(button());

    await activateAgain(user, button());

    expect(checkCase.check).toHaveBeenCalledTimes(1);
  });

  it("keeps focus and shows why, with no dialog, when the check ends as blocked", async () => {
    const { button, lock } = await held(checkCase, true);
    expectBusyWithFocus(button());

    await lock.release();

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        checkCase.blockedMessage,
      ),
    );
    await twoFrames();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button());
    expectAvailable(button());
  });

  it("keeps focus and shows the alert when the held check fails", async () => {
    // The check's read is issued before it can be held at the store, so the
    // failure is held at the check itself.
    const check = deferred<never>();
    vi.mocked(checkCase.check as () => Promise<never>).mockImplementationOnce(
      () => check.promise,
    );
    const { button } = await held(checkCase, false);
    expectBusyWithFocus(button());
    vi.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => check.reject(new Error("Read failed")));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        checkCase.failedMessage,
      ),
    );
    await twoFrames();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button());
    expectAvailable(button());
  });

  it("opens the dialog with focus on Cancel when the check passes", async () => {
    const { button, lock } = await held(checkCase, false);
    expectBusyWithFocus(button());

    await lock.release();

    await screen.findByRole("dialog");
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Cancel" }),
      ),
    );
    expectAvailable(button());
  });
});
