"use client";

import { useAppShell } from "@/hooks/useAppShell";
import {
  useTrainingFrequency,
  type ProgressFigures,
} from "@/hooks/useTrainingFrequency";
import {
  formatFrequency,
  notCountedMessage,
  PROGRESS_MESSAGES,
  unreadableGroupsMessage,
  unreadableMessage,
} from "@/lib/domain/trainingFrequency";
import { sectionTitleStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import ProgressGroupsSection from "./ProgressGroupsSection";
import ProgressLoadSection from "./ProgressLoadSection";

const noteStyle = { margin: 0, marginBottom: spacing.sm } as const;

function ProgressBody({ figures }: { figures: ProgressFigures }) {
  const unreadable = figures.unreadable > 0 && (
    <p style={noteStyle}>{unreadableMessage(figures.unreadable)}</p>
  );
  if (!figures.hasFinished) {
    return (
      <>
        <p style={noteStyle}>{PROGRESS_MESSAGES.noFinished}</p>
        {unreadable}
      </>
    );
  }
  return (
    <>
      <section
        aria-labelledby="progress-all-heading"
        style={{ marginBottom: spacing.lg }}
      >
        <h2 id="progress-all-heading" style={sectionTitleStyle}>
          All workouts
        </h2>
        <p style={{ margin: 0 }}>{formatFrequency(figures.overall)}</p>
      </section>
      <ProgressGroupsSection figures={figures} />
      {figures.notCounted > 0 && (
        <p style={noteStyle}>{notCountedMessage(figures.notCounted)}</p>
      )}
      {figures.load.groupsExist && <ProgressLoadSection load={figures.load} />}
      {figures.unreadableGroups > 0 && (
        <p style={noteStyle}>
          {unreadableGroupsMessage(figures.unreadableGroups)}
        </p>
      )}
      {unreadable}
    </>
  );
}

/**
 * `/progress`: training frequency over the last 4 weeks (progress-dashboard) and the 12-week load
 * increase (progress-load-increase).
 */
export default function ProgressScreen() {
  const { db } = useAppShell();
  const figures = useTrainingFrequency(db);
  if (figures.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {PROGRESS_MESSAGES.loadFailed}
      </p>
    );
  }
  if (figures.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  return <ProgressBody figures={figures.value} />;
}
