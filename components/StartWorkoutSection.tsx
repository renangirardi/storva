"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useWorkoutLibrary } from "@/hooks/useWorkoutList";
import {
  startWorkoutSession,
  type StartRefusalStatus,
} from "@/lib/db/startWorkoutSession";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { formatExerciseCount } from "@/lib/domain/formatExerciseCount";
import { isWorkoutArchived } from "@/lib/domain/workout";
import { UNREADABLE_SESSION_MESSAGES } from "@/lib/domain/unreadableSessionMessages";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import { logEvent } from "@/lib/platform/logEvent";
import {
  alertBoxStyle,
  hintTextStyle,
  primaryButtonStyle,
  sectionTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import Icon from "./Icon";
import NoStartableWorkouts from "./NoStartableWorkouts";

export const SESSION_PATH = "/session";

export interface StartWorkoutSectionProps {
  db: StorvaDatabase;
  /** Known to be none left: hides a refusal that no longer applies. */
  noUnreadableSession?: boolean;
}

const REFUSALS: Record<StartRefusalStatus, string> = {
  "unreadable-in-progress": UNREADABLE_SESSION_MESSAGES.startRefused,
  "workout-not-found": SESSION_MESSAGES.workoutGone,
  "unreadable-workout": SESSION_MESSAGES.unreadableWorkout,
  "missing-exercise": SESSION_MESSAGES.missingExercise,
  "unreadable-exercise": SESSION_MESSAGES.unreadableExercise,
};

/**
 * Home's `Start a workout` (Feature Brief scope item 2): every active workout, A-Z,
 * each with its exercise count and a `Start` button. Starting needs no
 * confirmation; `Discard workout` undoes a mistaken start. It still waits on
 * the exercise list, so its loading and failure states keep their meaning.
 */
export default function StartWorkoutSection({
  db,
  noUnreadableSession = false,
}: StartWorkoutSectionProps) {
  const headingId = useId();
  const router = useRouter();
  const workouts = useWorkoutLibrary(db);
  const exercises = useExerciseList(db);
  // At most one row message: the outcome of the last `Start` tap.
  const [rowMessage, setRowMessage] = useState<{
    workoutId: string;
    message: string;
  } | null>(null);
  // State updates are not synchronous, so a fast double tap could start
  // twice; the ref closes that gap (the transaction refuses a second
  // session anyway).
  const startingRef = useRef(false);

  async function handleStart(workoutId: string) {
    if (startingRef.current) {
      return;
    }
    startingRef.current = true;
    try {
      const result = await startWorkoutSession(db, workoutId, new Date());
      if (
        result.status === "started" ||
        result.status === "already-in-progress"
      ) {
        setRowMessage(null);
        router.push(SESSION_PATH);
        return;
      }
      setRowMessage({ workoutId, message: REFUSALS[result.status] });
    } catch (error) {
      logEvent("error", "Starting a workout session failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setRowMessage({ workoutId, message: SESSION_MESSAGES.startFailed });
    } finally {
      startingRef.current = false;
    }
  }

  const refusalOver =
    noUnreadableSession &&
    rowMessage?.message === UNREADABLE_SESSION_MESSAGES.startRefused;

  // Archived workouts leave this list (workout-archive); the rest stay A-Z.
  const startable =
    workouts.status === "ready"
      ? workouts.value.readable.filter((w) => !isWorkoutArchived(w))
      : [];

  let content;
  if (workouts.status === "failed" || exercises.status === "failed") {
    content = (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your workouts. Reload storva to try again."}
      </p>
    );
  } else if (workouts.status === "loading" || exercises.status === "loading") {
    content = (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  } else if (startable.length === 0) {
    content = <NoStartableWorkouts library={workouts.value} />;
  } else {
    content = (
      <ul
        style={{
          display: "flex",
          flexDirection: "column",
          gap: spacing.sm,
          margin: 0,
          padding: 0,
          listStyle: "none",
        }}
      >
        {startable.map((workout) => (
          <li
            key={workout.id}
            style={{
              padding: spacing.sm,
              borderRadius: radius.surface,
              backgroundColor: colors.surface,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: spacing.sm,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <span
                  style={{
                    ...wrapTextStyle,
                    display: "block",
                    fontWeight: 600,
                  }}
                >
                  {workout.name}
                </span>
                <span
                  style={{
                    ...hintTextStyle,
                    ...wrapTextStyle,
                    display: "block",
                  }}
                >
                  {formatExerciseCount(workout.items.length)}
                </span>
              </div>
              <button
                type="button"
                // Starts with the visible label (WCAG 2.5.3 Label in Name).
                aria-label={`Start, ${workout.name}`}
                onClick={() => void handleStart(workout.id)}
                style={primaryButtonStyle}
              >
                <Icon name="start" />
                Start
              </button>
            </div>
            {rowMessage?.workoutId === workout.id && !refusalOver && (
              <p role="alert" style={alertBoxStyle}>
                {rowMessage.message}
              </p>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby={headingId} style={{ marginTop: spacing.lg }}>
      {/* Focused by script only, after a discard on Home. */}
      <h2 id={headingId} tabIndex={-1} style={sectionTitleStyle}>
        Start a workout
      </h2>
      {content}
    </section>
  );
}
