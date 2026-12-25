import { act, screen } from "@testing-library/react";
import type { RefObject } from "react";
import { vi, type Mock } from "vitest";
import ConfirmedDiscardButton from "@/components/ConfirmedDiscardButton";
import SessionEditorActions from "@/components/SessionEditorActions";
import UnreadableMuscleGroupItem from "@/components/UnreadableMuscleGroupItem";
import type {
  ConfirmFinishResult,
  SessionEditor,
} from "@/lib/db/createSessionEditor";
import {
  deleteMuscleGroup,
  deleteUnreadableMuscleGroup,
} from "@/lib/db/deleteMuscleGroup";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import {
  atStore,
  mount,
  named,
  spied,
  type DialogCaller,
} from "./busyDialogCallers";
import { deferred } from "./heldAction";
import { pushDay, sessionOf } from "./sessionFixtures";
import { nullNamePeito, renderGroups } from "./unreadableMuscleGroupFixtures";

// The callers of `ConfirmDialog` for muscle groups and the session in
// progress; see `busyDialogCallers.tsx`.

const noop = () => {};

const muscleGroupCallers: DialogCaller[] = [
  {
    caller: "UnreadableMuscleGroupItem",
    confirmLabel: "Delete",
    failure: "Couldn't delete the muscle group. Try again.",
    render: async (db) => {
      const record = await nullNamePeito(db);
      const user = mount(
        <ul>
          <UnreadableMuscleGroupItem
            db={db}
            group={{ key: record.id, name: undefined }}
            deleteLabel="Delete it"
            onGone={noop}
          />
        </ul>,
      );
      return {
        user,
        opener: named("Delete it"),
        action: spied(deleteUnreadableMuscleGroup),
        hold: atStore(db, "muscle_groups"),
      };
    },
  },
  {
    caller: "MuscleGroupDeleteDialog",
    confirmLabel: "Delete",
    failure: "Couldn't delete the muscle group. Try again.",
    render: async (db) => {
      const { user } = await renderGroups(db);
      await screen.findByRole("button", { name: "Delete Peito" });
      return {
        user,
        opener: named("Delete Peito"),
        action: spied(deleteMuscleGroup),
        hold: atStore(db, "muscle_groups"),
      };
    },
  },
];

const finishRef: RefObject<HTMLButtonElement | null> = { current: null };

const sessionCallers: DialogCaller[] = [
  {
    caller: "SessionEditorActions (Finish)",
    confirmLabel: "Finish",
    failure: null,
    render: async () => {
      const finish = deferred<ConfirmFinishResult>();
      const confirmFinish = vi.fn(() => finish.promise);
      const editor = {
        prepareFinish: async () => ({ status: "ready" }),
        confirmFinish,
        discard: async () => true,
      } as unknown as SessionEditor;
      const { workout, bench, running } = pushDay();
      const user = mount(
        <SessionEditorActions
          editor={editor}
          session={sessionOf(workout, [bench, running])}
          saveFailed={null}
          finishMessage={null}
          finishButtonRef={finishRef}
          focusField={noop}
          onFinished={noop}
          onDiscarded={noop}
        />,
      );
      const hold = async () => ({
        fail: () => act(async () => finish.resolve({ status: "not-finished" })),
      });
      return {
        user,
        opener: named("Finish workout"),
        action: confirmFinish as Mock,
        hold,
      };
    },
  },
  {
    caller: "ConfirmedDiscardButton",
    confirmLabel: "Discard",
    failure: SESSION_MESSAGES.discardFailed,
    render: async () => {
      const discard = deferred<boolean>();
      const action = vi.fn(() => discard.promise);
      const user = mount(
        <ConfirmedDiscardButton confirmation="Discard it?" discard={action} />,
      );
      const hold = async () => ({
        fail: () => act(async () => discard.reject(new Error("Quota"))),
      });
      return {
        user,
        opener: named("Discard workout"),
        action: action as Mock,
        hold,
      };
    },
  },
];

export const OTHER_CALLERS: DialogCaller[] = [
  ...muscleGroupCallers,
  ...sessionCallers,
];
