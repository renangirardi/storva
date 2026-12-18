import Link from "next/link";
import {
  formatFrequency,
  PROGRESS_MESSAGES,
  type TrainingFrequency,
} from "@/lib/domain/trainingFrequency";
import {
  secondaryButtonStyle,
  sectionTitleStyle,
  wrapTextStyle,
} from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";

const listStyle = {
  display: "flex",
  flexDirection: "column",
  gap: spacing.sm,
  margin: 0,
  padding: 0,
  listStyle: "none",
} as const;

function GroupsBody({ figures }: { figures: TrainingFrequency }) {
  if (!figures.groupsExist) {
    return (
      <>
        <p style={{ margin: 0, marginBottom: spacing.sm }}>
          {PROGRESS_MESSAGES.noGroups}
        </p>
        <Link
          href="/settings/muscle-groups"
          style={{ ...secondaryButtonStyle, textDecoration: "none" }}
        >
          Manage muscle groups
        </Link>
      </>
    );
  }
  if (figures.rows.length === 0) {
    return <p style={{ margin: 0 }}>{PROGRESS_MESSAGES.noneTrained}</p>;
  }
  return (
    <ul style={listStyle}>
      {figures.rows.map(({ group, count }) => (
        <li key={group.id} style={wrapTextStyle}>
          <div style={{ fontWeight: 600 }}>{group.name}</div>
          <div style={{ color: colors.textMuted }}>
            {formatFrequency(count)}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The `By muscle group` section of `/progress` (progress-dashboard scope 5, 6). */
export default function ProgressGroupsSection({
  figures,
}: {
  figures: TrainingFrequency;
}) {
  return (
    <section
      aria-labelledby="progress-groups-heading"
      style={{ marginBottom: spacing.lg }}
    >
      <h2 id="progress-groups-heading" style={sectionTitleStyle}>
        By muscle group
      </h2>
      <GroupsBody figures={figures} />
    </section>
  );
}
