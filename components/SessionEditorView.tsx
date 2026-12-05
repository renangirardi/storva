"use client";

import { useEffect, useId, useRef, useState } from "react";
import type {
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import { finishConfirmationMessage } from "@/lib/domain/checkFinishPreconditions";
import { findCurrentExerciseIndex } from "@/lib/domain/findCurrentExerciseIndex";
import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import {
  SESSION_MESSAGES,
  type InProgressSession,
} from "@/lib/domain/workoutSession";
import {
  alertBoxStyle,
  areaTitleStyle,
  primaryButtonStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import ConfirmedDiscardButton from "./ConfirmedDiscardButton";
import Icon from "./Icon";
import { minutesSecondsInputId } from "./MinutesSecondsField";
import SessionExerciseSection from "./SessionExerciseSection";

export interface SessionEditorViewProps {
  editor: SessionEditor;
  snapshot: SessionEditorSnapshot;
  session: InProgressSession;
  onFinished: (workoutName: string, outcomes: EntryFinishOutcome[]) => void;
  onDiscarded: () => void;
}

/**
 * The fields and buttons of one session. Rendered with the session's id as
 * its key, so another session starts with nothing carried over.
 */
export default function SessionEditorView({
  editor,
  snapshot,
  session,
  onFinished,
  onDiscarded,
}: SessionEditorViewProps) {
  const idPrefix = useId();
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [finishing, setFinishing] = useState(false);
  // State updates are not synchronous, so a fast double tap on `Finish` in
  // the dialog could finish twice; the ref closes that gap.
  const finishingRef = useRef(false);
  const finishButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => editor.sync(session), [editor, session]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        editor.saveDrafts();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      editor.leaveScreen();
    };
  }, [editor]);

  const { drafts, errors, saveFailed, finishMessage } = snapshot;
  const fieldId = (key: string) => `${idPrefix}-${key}`;
  const currentIndex = findCurrentExerciseIndex(session.exercises);

  function focusField(key: string) {
    const error = editor.getSnapshot().errors[key];
    const id = key.startsWith("duration-")
      ? minutesSecondsInputId(fieldId(key), error?.parts?.[0] ?? "minutes")
      : fieldId(key);
    document.getElementById(id)?.focus();
  }

  async function handleFinishClick() {
    const result = await editor.prepareFinish();
    if (result.status === "ready") {
      setConfirmingFinish(true);
    } else if (result.status === "invalid-field") {
      focusField(result.key);
    }
  }

  async function handleFinishConfirm() {
    if (finishingRef.current) {
      return;
    }
    finishingRef.current = true;
    setFinishing(true);
    const result = await editor.confirmFinish(() => new Date());
    finishingRef.current = false;
    setFinishing(false);
    setConfirmingFinish(false);
    if (result.status === "finished") {
      onFinished(session.workoutName, result.outcomes);
    }
  }

  return (
    <>
      <h1
        style={{ ...areaTitleStyle(colors.accentWorkouts), ...wrapTextStyle }}
      >
        {session.workoutName}
      </h1>
      {saveFailed === "screen" && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
          {SESSION_MESSAGES.saveFailed}
        </p>
      )}
      {session.exercises.map((entry, index) => (
        <SessionExerciseSection
          key={entry.exerciseId}
          entry={entry}
          fieldId={fieldId}
          drafts={drafts}
          errors={errors}
          onFieldInput={editor.typeText}
          onFieldBlur={editor.leaveField}
          onEdit={editor.act}
          current={index === currentIndex}
        />
      ))}
      <div style={{ marginTop: spacing.lg }}>
        <button
          ref={finishButtonRef}
          type="button"
          onClick={() => void handleFinishClick()}
          style={primaryButtonStyle}
        >
          <Icon name="finish" />
          Finish workout
        </button>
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
      </div>
      <div style={{ marginTop: spacing.md }}>
        <ConfirmedDiscardButton
          confirmation={SESSION_MESSAGES.discardConfirmation}
          discard={editor.discard}
          onDiscarded={onDiscarded}
        />
      </div>
      <ConfirmDialog
        open={confirmingFinish}
        message={finishConfirmationMessage(session)}
        confirmLabel="Finish"
        confirmIcon="finish"
        confirmTone="primary"
        onConfirm={() => void handleFinishConfirm()}
        onCancel={() => setConfirmingFinish(false)}
        busy={finishing}
        returnFocusRef={finishButtonRef}
      />
    </>
  );
}
