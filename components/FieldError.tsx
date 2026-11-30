import { alertBoxStyle } from "@/styles/controls";

export interface FieldErrorProps {
  id: string;
  message: string | undefined;
}

/** A validation message under a field, announced as it appears. */
export default function FieldError({ id, message }: FieldErrorProps) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} role="alert" style={alertBoxStyle}>
      {message}
    </p>
  );
}
