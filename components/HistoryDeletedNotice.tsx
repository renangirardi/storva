import type { Ref } from "react";
import { spacing } from "@/styles/tokens";

export interface HistoryDeletedNoticeProps {
  message: string;
  ref: Ref<HTMLParagraphElement>;
}

/** The line above the list after a delete (workout-history scope 9). */
export default function HistoryDeletedNotice({
  message,
  ref,
}: HistoryDeletedNoticeProps) {
  return (
    <p
      ref={ref}
      role="status"
      tabIndex={-1}
      style={{ margin: 0, marginBottom: spacing.md }}
    >
      {message}
    </p>
  );
}
