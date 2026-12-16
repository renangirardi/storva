"use client";

import { useEffect, useId, useRef, useState } from "react";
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
import { revealAndFocus } from "@/lib/platform/revealField";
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
import SessionExerciseList from "./SessionExerciseList";
import SessionProgressBar from "./SessionProgressBar";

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

  // Keeps focus and scroll targets below the sticky progress band.
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollPaddingTop = `${spacing.xl}px`;
    return () => {
      root.style.removeProperty("scroll-padding-top");
    };
  }, []);

  const { drafts, errors, saveFailed, finishMessage } = snapshot;
  const fieldId = (key: string) => `${idPrefix}-${key}`;

  function focusField(key: string) {
    const error = editor.getSnapshot().errors[key];
    const id = key.startsWith("duration-")
      ? minutesSecondsInputId(fieldId(key), error?.parts?.[0] ?? "minutes")
      : fieldId(key);
    revealAndFocus(id);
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
      <SessionProgressBar exercises={session.exercises} />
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
      <SessionExerciseList
        exercises={session.exercises}
        editor={editor}
        fieldId={fieldId}
        drafts={drafts}
        errors={errors}
        finishButtonRef={finishButtonRef}
      />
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
