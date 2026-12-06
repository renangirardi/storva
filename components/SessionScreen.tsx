"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useInProgressSession } from "@/hooks/useInProgressSession";
import { useSessionEditor } from "@/hooks/useSessionEditor";
import { useSessionExpiryCheck } from "@/hooks/useSessionExpiryCheck";
import { useSessionExpiryNotice } from "@/hooks/useSessionExpiryNotice";
import { endedSessionMessage } from "@/lib/domain/endedSessionMessage";
import {
  formatFinishSummaryLine,
  type EntryFinishOutcome,
} from "@/lib/domain/formatFinishSummaryLine";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import {
  alertBoxStyle,
  areaTitleStyle,
  navLinkStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import SessionEditorView from "./SessionEditorView";
import UnreadableSessionSections from "./UnreadableSessionSections";
import WorkoutSavedSummary from "./WorkoutSavedSummary";

const HOME_PATH = "/";

/**
 * `/session` (Feature Brief scope items 4-8): the workout in progress, or why
 * there is none.
 */
export default function SessionScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const checked = useSessionExpiryCheck(db);
  const session = useInProgressSession(db);
  const notice = useSessionExpiryNotice(db);
  const current =
    checked && session.status === "ready" ? session.value.readable : undefined;
  const shown = useSessionEditor(db, current);

  const [summary, setSummary] = useState<{
    sessionId: string;
    workoutName: string;
    lines: string[];
  } | null>(null);
  const [leaving, setLeaving] = useState(false);

  if (!db || leaving) {
    return null;
  }

  function leaveToHome() {
    setLeaving(true);
    router.push(HOME_PATH);
  }

  function handleFinished(
    sessionId: string,
    workoutName: string,
    outcomes: EntryFinishOutcome[],
  ) {
    setSummary({
      sessionId,
      workoutName,
      lines: outcomes.map(formatFinishSummaryLine),
    });
  }

  if (summary) {
    return (
      <>
        <h1
          style={{ ...areaTitleStyle(colors.accentWorkouts), ...wrapTextStyle }}
        >
          {summary.workoutName}
        </h1>
        <WorkoutSavedSummary
          lines={summary.lines}
          sessionId={summary.sessionId}
        />
      </>
    );
  }

  if (
    !checked ||
    session.status === "loading" ||
    (!current && notice.status === "loading")
  ) {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  if (session.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load the workout. Reload storva to try again."}
      </p>
    );
  }

  const snapshot = shown?.snapshot;
  // While this window ends the session, the fields stay until it is done.
  if (
    shown &&
    (shown.snapshot.ending || (current && !shown.snapshot.refused))
  ) {
    return (
      <SessionEditorView
        key={shown.editor.sessionId}
        editor={shown.editor}
        snapshot={shown.snapshot}
        session={current ?? shown.snapshot.session}
        onFinished={(workoutName, outcomes) =>
          handleFinished(shown.editor.sessionId, workoutName, outcomes)
        }
        onDiscarded={leaveToHome}
      />
    );
  }

  const { unreadable } = session.value;
  const message =
    endedSessionMessage({
      notice: notice.status === "ready" ? notice.value : undefined,
      shown: snapshot?.session,
      refused: snapshot?.refused ?? false,
    }) ??
    (unreadable.length === 0
      ? SESSION_MESSAGES.noWorkoutInProgress
      : undefined);
  // That session has not ended, so a failed write is still a failed write.
  const becameUnreadable = unreadable.some(
    ({ key }) => key === snapshot?.session.id,
  );
  const changeNotSaved =
    !becameUnreadable && (snapshot?.changeRefused || snapshot?.hasUnsavedDraft);

  return (
    <>
      <h1 style={areaTitleStyle(colors.accentWorkouts)}>Workout</h1>
      {message !== undefined && (
        <p role="status" style={{ margin: 0, marginBottom: spacing.sm }}>
          {message}
        </p>
      )}
      {changeNotSaved && (
        <p role="alert" style={alertBoxStyle}>
          {SESSION_MESSAGES.changeNotSaved}
        </p>
      )}
      {becameUnreadable && snapshot?.saveFailed && (
        <p role="alert" style={alertBoxStyle}>
          {SESSION_MESSAGES.saveFailed}
        </p>
      )}
      {becameUnreadable &&
        snapshot?.finishMessage === SESSION_MESSAGES.finishFailed && (
          <p role="alert" style={alertBoxStyle}>
            {snapshot.finishMessage}
          </p>
        )}
      <UnreadableSessionSections
        db={db}
        sessions={unreadable}
        onDiscarded={leaveToHome}
      />
      <Link href={HOME_PATH} style={navLinkStyle}>
        Home
      </Link>
    </>
  );
}
