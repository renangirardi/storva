"use client";

import { useEffect, useRef } from "react";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { spacing } from "@/styles/tokens";

/** `Deleted from history.`, focused on arrival (workout-history scope 9). */
export default function HistoryDeletedNotice() {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p
      ref={ref}
      role="status"
      tabIndex={-1}
      style={{ margin: 0, marginBottom: spacing.md }}
    >
      {HISTORY_MESSAGES.deleted}
    </p>
  );
}
