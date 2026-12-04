"use client";

import { useEffect, useRef } from "react";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import { wrapTextStyle } from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import WorkoutSavedLinks from "./WorkoutSavedLinks";

export interface WorkoutSavedSummaryProps {
  /** One line per exercise, in session order. */
  lines: readonly string[];
  /** The finished session, for `View in history` (workout-history scope 7). */
  sessionId?: string;
}

/**
 * Shown on `/session` right after `Finish` (Feature Brief scope item 8). It
 * lives only in this screen's memory: a reload shows the empty state.
 */
export default function WorkoutSavedSummary({
  lines,
  sessionId,
}: WorkoutSavedSummaryProps) {
  const statusRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    statusRef.current?.focus();
  }, []);

  return (
    <div>
      <p
        ref={statusRef}
        role="status"
        // Focusable only by script, so focus can move to the outcome.
        tabIndex={-1}
        style={{
          margin: 0,
          marginBottom: spacing.md,
          padding: spacing.sm,
          borderRadius: radius.control,
          backgroundColor: colors.surface,
          fontWeight: 600,
        }}
      >
        {SESSION_MESSAGES.workoutSaved}
      </p>
      <ul
        style={{
          margin: 0,
          marginBottom: spacing.md,
          paddingInlineStart: spacing.lg,
        }}
      >
        {lines.map((line, index) => (
          // The lines never change once shown, so the position is stable.
          <li key={index} style={wrapTextStyle}>
            {line}
          </li>
        ))}
      </ul>
      <WorkoutSavedLinks sessionId={sessionId} />
    </div>
  );
}
