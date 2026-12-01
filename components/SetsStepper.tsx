import {
  canStepPlannedSets,
  stepPlannedSets,
  type StepDirection,
} from "@/lib/domain/stepPlannedSets";
import {
  inputStyle,
  labelStyle,
  secondaryButtonStyle,
  unavailableButtonStyle,
  visuallyHiddenStyle,
} from "@/styles/controls";
import { sizing, spacing } from "@/styles/tokens";
import FieldError from "./FieldError";

export interface SetsStepperProps {
  /** The text field's id; its error message uses `<id>-error`. */
  id: string;
  exerciseName: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * `−`, a numeric field and `+` for one workout row's planned sets. A typed
 * value is only validated on Save; the buttons first pull it back into 1-20.
 */
export default function SetsStepper({
  id,
  exerciseName,
  value,
  onChange,
  error,
}: SetsStepperProps) {
  const errorId = `${id}-error`;

  function stepButton(direction: StepDirection, symbol: string, name: string) {
    const available = canStepPlannedSets(value, direction);
    return (
      <button
        type="button"
        aria-label={name}
        // aria-disabled rather than disabled: focus stays on the button when
        // a tap takes the value to 1 or 20.
        aria-disabled={available ? undefined : true}
        onClick={() => {
          if (available) {
            onChange(stepPlannedSets(value, direction));
          }
        }}
        style={{
          ...secondaryButtonStyle,
          paddingInline: 0,
          ...(available ? {} : unavailableButtonStyle),
        }}
      >
        {symbol}
      </button>
    );
  }

  return (
    <div>
      <label htmlFor={id} style={labelStyle}>
        Sets<span style={visuallyHiddenStyle}> for {exerciseName}</span>
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
        {stepButton(-1, "−", `Fewer sets for ${exerciseName}`)}
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          style={{
            ...inputStyle,
            width: sizing.touchTarget * 1.5,
            textAlign: "center",
          }}
        />
        {stepButton(1, "+", `More sets for ${exerciseName}`)}
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
}
