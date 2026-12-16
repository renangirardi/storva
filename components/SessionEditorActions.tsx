"use client";

import type { RefObject } from "react";
import { useFinishFlow } from "@/hooks/useFinishFlow";
import type {
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import { finishConfirmationMessage } from "@/lib/domain/checkFinishPreconditions";
import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import {
  SESSION_MESSAGES,
  type InProgressSession,
} from "@/lib/domain/workoutSession";
import { alertBoxStyle, primaryButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import ConfirmedDiscardButton from "./ConfirmedDiscardButton";
import Icon from "./Icon";

export interface SessionEditorActionsProps {
  editor: SessionEditor;
  session: InProgressSession;
  saveFailed: SessionEditorSnapshot["saveFailed"];
  finishMessage: SessionEditorSnapshot["finishMessage"];
  finishButtonRef: RefObject<HTMLButtonElement | null>;
  /** Moves focus to the field named by an invalid-field result. */
  focusField: (key: string) => void;
  onFinished: (workoutName: string, outcomes: EntryFinishOutcome[]) => void;
  onDiscarded: () => void;
}

function FinishAlerts({
  saveFailed,
  finishMessage,
}: Pick<SessionEditorActionsProps, "saveFailed" | "finishMessage">) {
  return (
    <>
      {saveFailed === "finish" && (
        <p role="alert" style={alertBoxStyle}>
          {SESSION_MESSAGES.saveFailed}
        </p>
      )}
      {finishMessage && (
        <p role="alert" style={alertBoxStyle}>
          {finishMessage}
        </p>
      )}
    </>
  );
}

function DiscardRow({
  editor,
  onDiscarded,
}: Pick<SessionEditorActionsProps, "editor" | "onDiscarded">) {
  return (
    <div style={{ marginTop: spacing.md }}>
      <ConfirmedDiscardButton
        confirmation={SESSION_MESSAGES.discardConfirmation}
        discard={editor.discard}
        onDiscarded={onDiscarded}
      />
    </div>
  );
}

/** The Finish button, its alerts and dialog, and the discard button. */
export default function SessionEditorActions({
  editor,
  session,
  saveFailed,
  finishMessage,
  finishButtonRef,
  focusField,
  onFinished,
  onDiscarded,
}: SessionEditorActionsProps) {
  const flow = useFinishFlow({
    editor,
    workoutName: session.workoutName,
    focusField,
    onFinished,
  });

  return (
    <>
      <div style={{ marginTop: spacing.lg }}>
        <button
          ref={finishButtonRef}
          type="button"
          onClick={() => void flow.handleClick()}
          style={primaryButtonStyle}
        >
          <Icon name="finish" />
          Finish workout
        </button>
        <FinishAlerts saveFailed={saveFailed} finishMessage={finishMessage} />
      </div>
      <DiscardRow editor={editor} onDiscarded={onDiscarded} />
      <ConfirmDialog
        open={flow.confirming}
        message={finishConfirmationMessage(session)}
        confirmLabel="Finish"
        confirmIcon="finish"
        confirmTone="primary"
        onConfirm={() => void flow.handleConfirm()}
        onCancel={flow.cancel}
        busy={flow.finishing}
        returnFocusRef={finishButtonRef}
      />
    </>
  );
}
