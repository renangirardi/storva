import {
  formatLoadIncrease,
  LOAD_MESSAGES,
  type LoadIncrease,
} from "@/lib/domain/loadIncrease";
import { listStyle, sectionTitleStyle, wrapTextStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";

/** The `Load increase by muscle group` section of `/progress` (progress-load-increase scope 3). */
export default function ProgressLoadSection({ load }: { load: LoadIncrease }) {
  return (
    <section
      aria-labelledby="progress-load-heading"
      style={{ marginBottom: spacing.lg }}
    >
      <h2 id="progress-load-heading" style={sectionTitleStyle}>
        {LOAD_MESSAGES.heading}
      </h2>
      <p
        style={{ margin: 0, marginBottom: spacing.sm, color: colors.textMuted }}
      >
        {LOAD_MESSAGES.explanation}
      </p>
      {load.rows.length === 0 ? (
        <p style={{ margin: 0 }}>{LOAD_MESSAGES.none}</p>
      ) : (
        <ul style={listStyle}>
          {load.rows.map(({ group, percent, exerciseCount }) => (
            <li key={group.id} style={wrapTextStyle}>
              <div style={{ fontWeight: 600 }}>{group.name}</div>
              <div style={{ color: colors.textMuted }}>
                {formatLoadIncrease(percent, exerciseCount)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
