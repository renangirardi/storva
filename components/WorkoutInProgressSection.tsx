"use client";

import Link from "next/link";
import { useId } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { formatSessionStarted } from "@/lib/domain/formatSessionDate";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import {
  primaryLinkButtonStyle,
  sectionTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import DiscardWorkoutButton from "./DiscardWorkoutButton";
import Icon from "./Icon";
import { SESSION_PATH } from "./StartWorkoutSection";

export interface WorkoutInProgressSectionProps {
  db: StorvaDatabase;
  session: Pick<InProgressSession, "id" | "workoutName" | "startedAt">;
  onDiscarded?: () => void;
}

/**
 * Home's `Workout in progress` (Feature Brief scope item 3). There is no
 * automatic redirect to `/session`; resuming is always a tap.
 */
export default function WorkoutInProgressSection({
  db,
  session,
  onDiscarded,
}: WorkoutInProgressSectionProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      style={{
        marginTop: spacing.lg,
        padding: spacing.sm,
        borderRadius: radius.surface,
        backgroundColor: colors.surface,
      }}
    >
      {/* Focused by script only, after a discard or a delete on Home. */}
      <h2 id={headingId} tabIndex={-1} style={sectionTitleStyle}>
        Workout in progress
      </h2>
      <p style={{ ...wrapTextStyle, margin: 0, fontWeight: 600 }}>
        {session.workoutName}
      </p>
      <p style={{ margin: 0, marginBottom: spacing.sm }}>
        {formatSessionStarted(session.startedAt)}
      </p>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          gap: spacing.sm,
        }}
      >
        <Link href={SESSION_PATH} style={primaryLinkButtonStyle}>
          <Icon name="start" />
          Resume
        </Link>
        <DiscardWorkoutButton
          db={db}
          sessionId={session.id}
          onDiscarded={onDiscarded}
        />
      </div>
    </section>
  );
}
