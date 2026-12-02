"use client";

import { discardUnreadableSession } from "@/lib/db/discardUnreadableSession";
import type { UnreadableSession } from "@/lib/db/getInProgressSessions";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { formatSessionStarted } from "@/lib/domain/formatSessionDate";
import {
  UNREADABLE_SESSION_MESSAGES,
  unreadableDiscardName,
  unreadableSectionName,
} from "@/lib/domain/unreadableSessionMessages";
import {
  alertBoxStyle,
  sectionTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import ConfirmedDiscardButton from "./ConfirmedDiscardButton";

export interface UnreadableSessionSectionProps {
  db: StorvaDatabase;
  session: UnreadableSession;
  /** 1-based. */
  position: number;
  count: number;
  onDiscarded?: () => void;
}

/** One in-progress record that can't be read (Feature Brief scope item 9a). */
export default function UnreadableSessionSection({
  db,
  session,
  position,
  count,
  onDiscarded,
}: UnreadableSessionSectionProps) {
  return (
    <section
      aria-label={unreadableSectionName(position, count)}
      style={{
        marginTop: spacing.lg,
        padding: spacing.sm,
        borderRadius: radius.surface,
        backgroundColor: colors.surface,
      }}
    >
      {/* Focused by script only, after a discard on Home. */}
      <h2 tabIndex={-1} style={sectionTitleStyle}>
        Workout in progress
      </h2>
      {session.workoutName !== undefined && (
        <p style={{ ...wrapTextStyle, margin: 0, fontWeight: 600 }}>
          {session.workoutName}
        </p>
      )}
      {session.startedAt !== undefined && (
        <p style={{ margin: 0 }}>{formatSessionStarted(session.startedAt)}</p>
      )}
      <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.sm }}>
        {UNREADABLE_SESSION_MESSAGES.explanation}
      </p>
      <ConfirmedDiscardButton
        accessibleName={unreadableDiscardName(position, count)}
        confirmation={UNREADABLE_SESSION_MESSAGES.discardConfirmation}
        discard={async () =>
          (await discardUnreadableSession(db, session.key)).status ===
          "discarded"
        }
        onDiscarded={onDiscarded}
      />
    </section>
  );
}
