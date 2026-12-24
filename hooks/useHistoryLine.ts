"use client";

import { useEffect, useRef, useState } from "react";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { useHistoryDeletedNotice } from "./useHistoryDeletedNotice";

/**
 * The line above the `/history` list: `Deleted from history.` on arrival from a
 * delete, then whatever the last row delete showed. It takes focus each time.
 * The effect belongs to the screen, so that it runs after a row's dialog has
 * closed in the same commit; while open, the dialog keeps focus to itself.
 */
export function useHistoryLine() {
  const deleted = useHistoryDeletedNotice();
  const [line, setLine] = useState<{ message: string } | null>(() =>
    deleted ? { message: HISTORY_MESSAGES.deleted } : null,
  );
  const lineRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => lineRef.current?.focus(), [line]);
  return {
    line,
    lineRef,
    showLine: (message: string) => setLine({ message }),
  };
}
