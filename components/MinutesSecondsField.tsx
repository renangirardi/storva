import type {
  ExerciseFieldError,
  TimePart,
} from "@/lib/domain/validateExerciseForm";
import {
  fieldStyle,
  inputStyle,
  labelStyle,
  visuallyHiddenStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import FieldError from "./FieldError";

export interface MinutesSecondsFieldProps {
  /** Prefix for the two inputs' ids: `<id>-minutes` and `<id>-seconds`. */
  id: string;
  legend: string;
  minutes: string;
  seconds: string;
  onMinutesChange: (value: string) => void;
  onSecondsChange: (value: string) => void;
  error?: ExerciseFieldError;
  /**
   * Read after each visible label by screen readers only, e.g.
   * `for set 2 of Running` gives `Minutes for set 2 of Running`.
   */
  labelContext?: string;
  /** Called when focus leaves both inputs, not when it moves between them. */
  onBlur?: () => void;
}

export function minutesSecondsInputId(id: string, part: TimePart): string {
  return `${id}-${part}`;
}

/** A duration entered as two whole-number fields, `Minutes` and `Seconds`. */
export default function MinutesSecondsField({
  id,
  legend,
  minutes,
  seconds,
  onMinutesChange,
  onSecondsChange,
  error,
  labelContext,
  onBlur,
}: MinutesSecondsFieldProps) {
  const errorId = `${id}-error`;
  const parts: [TimePart, string, string, (value: string) => void][] = [
    ["minutes", "Minutes", minutes, onMinutesChange],
    ["seconds", "Seconds", seconds, onSecondsChange],
  ];

  return (
    <fieldset
      style={{ ...fieldStyle, border: "none", padding: 0, marginInline: 0 }}
    >
      <legend style={{ ...labelStyle, padding: 0 }}>{legend}</legend>
      <div style={{ display: "flex", gap: spacing.sm }}>
        {parts.map(([part, label, value, onChange]) => {
          const inputId = minutesSecondsInputId(id, part);
          const invalid = error?.parts?.includes(part) ?? false;
          return (
            <div key={part} style={{ flex: 1 }}>
              <label htmlFor={inputId} style={labelStyle}>
                {label}
                {labelContext && (
                  <span style={visuallyHiddenStyle}> {labelContext}</span>
                )}
              </label>
              <input
                id={inputId}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onBlur={(event) => {
                  const group = event.currentTarget.closest("fieldset");
                  if (!group?.contains(event.relatedTarget)) {
                    onBlur?.();
                  }
                }}
                aria-invalid={invalid ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                style={inputStyle}
              />
            </div>
          );
        })}
      </div>
      <FieldError id={errorId} message={error?.message} />
    </fieldset>
  );
}
