"use client";

import { useEffect, useRef, useState } from "react";
import type { InProgressSessions } from "@/lib/db/getInProgressSessions";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import type { LiveQueryState } from "./useLiveQuery";

/**
 * Home's focus after a discard: once the session has left the screen, the
 * button that had focus is gone, so focus goes to the first heading of the
 * session area. Headings under `data-unreadable-workouts` are skipped: that
 * section is about workouts, not sessions.
 */
export function useFocusAfterDiscard(
  session: LiveQueryState<InProgressSessions>,
) {
  const sectionsRef = useRef<HTMLDivElement>(null);
  const discardedRef = useRef<string | null>(null);
  // Runs the effect when the discard is reported after the live update.
  const [discards, setDiscards] = useState(0);

  useEffect(() => {
    const discarded = discardedRef.current;
    if (discarded === null || session.status !== "ready") {
      return;
    }
    const { readable, unreadable } = session.value;
    const stillShown =
      (readable && recordKeyId(readable.id) === discarded) ||
      unreadable.some(
        ({ key }) => recordKeyId(key as IDBValidKey) === discarded,
      );
    if (!stillShown) {
      discardedRef.current = null;
      Array.from(sectionsRef.current?.querySelectorAll("h2") ?? [])
        .find((heading) => !heading.closest("[data-unreadable-workouts]"))
        ?.focus();
    }
  }, [session, discards]);

  function handleDiscarded(key: string) {
    discardedRef.current = key;
    setDiscards((count) => count + 1);
  }

  return { sectionsRef, handleDiscarded };
}
