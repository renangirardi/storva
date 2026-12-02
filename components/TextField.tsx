import type { HTMLAttributes } from "react";
import {
  fieldStyle,
  inputStyle,
  labelStyle,
  visuallyHiddenStyle,
} from "@/styles/controls";
import FieldError from "./FieldError";

export interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  /**
   * Read after the visible label by screen readers only, e.g.
   * `for set 2 of Bench press` gives `Load (kg) for set 2 of Bench press`.
   */
  labelContext?: string;
  onBlur?: () => void;
}

export default function TextField({
  id,
  label,
  value,
  onChange,
  error,
  inputMode,
  autoComplete = "off",
  labelContext,
  onBlur,
}: TextFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div style={fieldStyle}>
      <label htmlFor={id} style={labelStyle}>
        {label}
        {labelContext && (
          <span style={visuallyHiddenStyle}> {labelContext}</span>
        )}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        style={inputStyle}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
