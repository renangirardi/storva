import type { HTMLAttributes } from "react";
import { fieldStyle, inputStyle, labelStyle } from "@/styles/controls";
import FieldError from "./FieldError";

export interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
}

export default function TextField({
  id,
  label,
  value,
  onChange,
  error,
  inputMode,
  autoComplete = "off",
}: TextFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div style={fieldStyle}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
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
