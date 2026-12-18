import type { MeasurementKind } from "@/lib/domain/exercise";
import { fieldStyle, labelStyle } from "@/styles/controls";
import { colors, sizing, spacing } from "@/styles/tokens";

export const MEASUREMENT_LABELS: Record<MeasurementKind, string> = {
  load: "Load (kg and reps)",
  duration: "Duration (time)",
};

export interface MeasurementKindFieldProps {
  /** Name of the radio group. */
  name: string;
  kind: MeasurementKind;
  /** Edit mode: the kind is shown as text, with no control to change it. */
  fixed: boolean;
  onChange: (kind: MeasurementKind) => void;
}

/** The measurement kind: radios on create, plain text on edit. */
export default function MeasurementKindField({
  name,
  kind,
  fixed,
  onChange,
}: MeasurementKindFieldProps) {
  if (fixed) {
    return (
      <dl style={{ ...fieldStyle, marginTop: 0 }}>
        <dt style={labelStyle}>Measurement</dt>
        <dd style={{ margin: 0, color: colors.textMuted }}>
          {MEASUREMENT_LABELS[kind]}
        </dd>
      </dl>
    );
  }
  return (
    <fieldset
      style={{ ...fieldStyle, border: "none", padding: 0, marginInline: 0 }}
    >
      <legend style={{ ...labelStyle, padding: 0 }}>Measurement</legend>
      {(["load", "duration"] as const).map((option) => (
        <label
          key={option}
          style={{
            display: "flex",
            alignItems: "center",
            gap: spacing.sm,
            minHeight: sizing.touchTarget,
          }}
        >
          <input
            type="radio"
            name={name}
            value={option}
            checked={kind === option}
            onChange={() => onChange(option)}
            style={{ margin: 0, width: spacing.lg, height: spacing.lg }}
          />
          {MEASUREMENT_LABELS[option]}
        </label>
      ))}
    </fieldset>
  );
}
