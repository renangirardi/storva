"use client";

import { useEffect, useId, useRef } from "react";
import type {
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import {
  SESSION_MESSAGES,
  type InProgressSession,
} from "@/lib/domain/workoutSession";
import { revealAndFocus } from "@/lib/platform/revealField";
import {
  alertBoxStyle,
  areaTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { restTimerContentStyle } from "@/styles/restTimer";
import { colors, spacing } from "@/styles/tokens";
import { minutesSecondsInputId } from "./MinutesSecondsField";
import RestTimerBar from "./RestTimerBar";
import SessionEditorActions from "./SessionEditorActions";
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

  return (
    <>
      <div style={restTimerContentStyle}>
        <SessionProgressBar exercises={session.exercises} />
        <h1
          style={{ ...areaTitleStyle(colors.accentWorkouts), ...wrapTextStyle }}
        >
          {session.workoutName}
        </h1>
        {saveFailed === "screen" && (
          <p
            role="alert"
            style={{ ...alertBoxStyle, marginBottom: spacing.md }}
          >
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
        <SessionEditorActions
          editor={editor}
          session={session}
          saveFailed={saveFailed}
          finishMessage={finishMessage}
          finishButtonRef={finishButtonRef}
          focusField={focusField}
          onFinished={onFinished}
          onDiscarded={onDiscarded}
        />
      </div>
      <RestTimerBar exercises={session.exercises} />
    </>
  );
}
