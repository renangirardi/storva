import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { vi, type Mock } from "vitest";
import DeleteExerciseSection from "@/components/DeleteExerciseSection";
import DeleteHistoryEntrySection from "@/components/DeleteHistoryEntrySection";
import DeleteWorkoutSection from "@/components/DeleteWorkoutSection";
import HistoryRowDelete from "@/components/HistoryRowDelete";
import UnreadableExerciseItem from "@/components/UnreadableExerciseItem";
import UnreadableWorkoutItem from "@/components/UnreadableWorkoutItem";
import {
  deleteExercise,
  deleteUnreadableExercise,
} from "@/lib/db/deleteExercise";
import {
  deleteHistoryEntry,
  deleteUnreadableHistoryEntry,
} from "@/lib/db/deleteHistoryEntry";
import { deleteUnreadableWorkout, deleteWorkout } from "@/lib/db/deleteWorkout";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { loadExercise } from "./exerciseFixtures";
import { historyPushDay } from "./historyFixtures";
import { holdStore, spyOnStore } from "./rawIndexedDb";
import { legDay } from "./unreadableHistoryFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "./unreadableExerciseFixtures";
import { withoutItems } from "./unreadableWorkoutFixtures";
import { storedWorkout } from "./workoutFixtures";

// Callers of `ConfirmDialog` that delete a stored record, ready to be held; the
// others are in `busyOtherCallers.tsx`. The calling test file spies on the four
// `lib/db/delete*` modules with `vi.mock(..., { spy: true })`, only to count
// the calls.

export interface OpenedCaller {
  user: ReturnType<typeof userEvent.setup>;
  /** The button that opens the dialog. */
  opener: () => HTMLElement;
  /** The confirmed action, spied. */
  action: Mock;
  /** Keeps the action pending from now on. */
  hold: () => Promise<{ fail: () => Promise<void> }>;
}

export interface DialogCaller {
  caller: string;
  confirmLabel: string;
  /** The alert after the action fails; none for `Finish`. */
  failure: string | null;
  render: (db: StorvaDatabase) => Promise<OpenedCaller>;
}

export function mount(ui: ReactNode) {
  const user = userEvent.setup();
  render(ui);
  return user;
}

export const named = (name: string) => () =>
  screen.getByRole("button", { name });
export const spied = (action: unknown) =>
  vi.mocked(action as () => void) as Mock;

/** Holds a real write at its store; `fail` then makes that write throw. */
export function atStore(db: StorvaDatabase, store: string) {
  return async () => {
    const lock = await holdStore(db.name, store);
    return {
      fail: async () => {
        spyOnStore(store, "delete", () => true);
        await act(() => lock.release());
      },
    };
  };
}

const noop = () => {};

const workoutCallers: DialogCaller[] = [
  {
    caller: "DeleteWorkoutSection",
    confirmLabel: "Delete",
    failure: "Couldn't delete the workout. Try again.",
    render: async (db) => {
      const workout = storedWorkout("Push day", []);
      await db.table("workouts").add(workout);
      const user = mount(
        <DeleteWorkoutSection
          db={db}
          workout={workout}
          onDeleted={noop}
          onNotFound={noop}
        />,
      );
      return {
        user,
        opener: named("Delete workout"),
        action: spied(deleteWorkout),
        hold: atStore(db, "workouts"),
      };
    },
  },
  {
    caller: "UnreadableWorkoutItem",
    confirmLabel: "Delete",
    failure: "Couldn't delete the workout. Try again.",
    render: async (db) => {
      const record = withoutItems("Push day") as { id: string };
      await db.workouts.add(record as never);
      const user = mount(
        <UnreadableWorkoutItem
          as="div"
          db={db}
          workout={{ key: record.id, name: undefined }}
          deleteLabel="Delete it"
          onGone={noop}
        />,
      );
      return {
        user,
        opener: named("Delete it"),
        action: spied(deleteUnreadableWorkout),
        hold: atStore(db, "workouts"),
      };
    },
  },
];

const exerciseCallers: DialogCaller[] = [
  {
    caller: "DeleteExerciseSection",
    confirmLabel: "Delete",
    failure: "Couldn't delete the exercise. Try again.",
    render: async (db) => {
      const bench = loadExercise("Bench press");
      await db.exercises.add(bench);
      const user = mount(
        <DeleteExerciseSection db={db} exercise={bench} onDeleted={noop} />,
      );
      return {
        user,
        opener: named("Delete exercise"),
        action: spied(deleteExercise),
        hold: atStore(db, "exercises"),
      };
    },
  },
  {
    caller: "UnreadableExerciseItem",
    confirmLabel: "Delete",
    failure: "Couldn't delete the exercise. Try again.",
    render: async (db) => {
      const bench = loadExercise("Bench press");
      await addRawExercises(db, withNullMeasurement(bench));
      const user = mount(
        <UnreadableExerciseItem
          as="div"
          db={db}
          exercise={{ key: bench.id, name: undefined }}
          deleteLabel="Delete it"
          onGone={noop}
        />,
      );
      return {
        user,
        opener: named("Delete it"),
        action: spied(deleteUnreadableExercise),
        hold: atStore(db, "exercises"),
      };
    },
  },
];

export const HISTORY_SECTION: DialogCaller = {
  caller: "DeleteHistoryEntrySection",
  confirmLabel: "Delete",
  failure: "Couldn't delete the workout. Try again.",
  render: async (db) => {
    const { session } = historyPushDay();
    await db.workoutSessions.add(session);
    const user = mount(
      <DeleteHistoryEntrySection
        db={db}
        id={session.id}
        onDeleted={noop}
        onNotFound={noop}
      />,
    );
    return {
      user,
      opener: named("Delete from history"),
      action: spied(deleteHistoryEntry),
      hold: atStore(db, "workout_sessions"),
    };
  },
};

const historyCallers: DialogCaller[] = [
  HISTORY_SECTION,
  {
    caller: "HistoryRowDelete",
    confirmLabel: "Delete",
    failure: "Couldn't delete the workout. Try again.",
    render: async (db) => {
      const record = legDay({ status: "paused" });
      await db.table("workout_sessions").add(record);
      const user = mount(
        <HistoryRowDelete
          db={db}
          recordKey={record.id as string}
          details={{}}
          label="Delete row"
          onGone={noop}
          onClosedByRemoval={noop}
        />,
      );
      return {
        user,
        opener: named("Delete row"),
        action: spied(deleteUnreadableHistoryEntry),
        hold: atStore(db, "workout_sessions"),
      };
    },
  },
];

export const RECORD_CALLERS: DialogCaller[] = [
  ...workoutCallers,
  ...exerciseCallers,
  ...historyCallers,
];

export const dialog = () => screen.getByRole("dialog");
export const inDialog = (name: string) =>
  within(dialog()).getByRole("button", { name });
