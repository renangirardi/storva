"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useExerciseList } from "@/hooks/useExerciseList";
import { useWorkoutList } from "@/hooks/useWorkoutList";
import {
  startWorkoutSession,
  type StartWorkoutSessionResult,
} from "@/lib/db/startWorkoutSession";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { formatWorkoutSummary } from "@/lib/domain/formatWorkoutSummary";
import { indexExercisesById } from "@/lib/domain/resolveWorkoutItems";
import { UNREADABLE_SESSION_MESSAGES } from "@/lib/domain/unreadableSessionMessages";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import { logEvent } from "@/lib/platform/logEvent";
import {
  alertBoxStyle,
  hintTextStyle,
  primaryButtonStyle,
  primaryLinkButtonStyle,
  sectionTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import Icon from "./Icon";

export const SESSION_PATH = "/session";

export interface StartWorkoutSectionProps {
  db: StorvaDatabase;
  /** Known to be none left: hides a refusal that no longer applies. */
  noUnreadableSession?: boolean;
}

const REFUSALS: Record<
  Exclude<
    StartWorkoutSessionResult["status"],
    "started" | "already-in-progress"
  >,
  string
> = {
  "unreadable-in-progress": UNREADABLE_SESSION_MESSAGES.startRefused,
  "workout-not-found": SESSION_MESSAGES.workoutGone,
  "missing-exercise": SESSION_MESSAGES.missingExercise,
};

/**
 * Home's `Start a workout` (Feature Brief scope item 2): every workout, A-Z,
 * each with a `Start` button. Starting needs no confirmation; `Discard
 * workout` undoes a mistaken start.
 */
export default function StartWorkoutSection({
  db,
  noUnreadableSession = false,
}: StartWorkoutSectionProps) {
  const headingId = useId();
  const router = useRouter();
  const workouts = useWorkoutList(db);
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
  } else if (workouts.value.length === 0) {
    content = (
      <>
        <p style={{ margin: 0, marginBottom: spacing.sm }}>No workouts yet.</p>
        <Link href="/workouts/new" style={primaryLinkButtonStyle}>
          <Icon name="add" />
          New workout
        </Link>
      </>
    );
  } else {
    const exercisesById = indexExercisesById(exercises.value);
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
        {workouts.value.map((workout) => (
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
                  {formatWorkoutSummary(workout.items, exercisesById)}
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
