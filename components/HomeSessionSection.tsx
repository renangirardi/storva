"use client";

import { useEffect, useRef, useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useInProgressSession } from "@/hooks/useInProgressSession";
import { useSessionExpiryCheck } from "@/hooks/useSessionExpiryCheck";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { spacing } from "@/styles/tokens";
import StartWorkoutSection from "./StartWorkoutSection";
import UnreadableSessionSections from "./UnreadableSessionSections";
import WorkoutInProgressSection from "./WorkoutInProgressSection";

/**
 * Home's session area: `Workout in progress` while a session runs, `Start a
 * workout` otherwise, following the database live. It waits for its own
 * expiry check, so a session from an earlier day is never offered. Records
 * that can't be read come first (scope item 9a). After a discard, focus goes
 * to the first section left, because the button that had it is gone.
 */
export default function HomeSessionSection() {
  const { db } = useAppShell();
  const checked = useSessionExpiryCheck(db);
  const session = useInProgressSession(db);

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
      sectionsRef.current?.querySelector<HTMLElement>("h2")?.focus();
    }
  }, [session, discards]);

  function handleDiscarded(key: string) {
    discardedRef.current = key;
    setDiscards((count) => count + 1);
  }

  if (!db || !checked || session.status === "loading") {
    return null;
  }
  if (session.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0, marginTop: spacing.lg }}>
        {"Couldn't load the workout in progress. Reload storva to try again."}
      </p>
    );
  }
  const { readable, unreadable } = session.value;
  return (
    <div ref={sectionsRef}>
      <UnreadableSessionSections
        db={db}
        sessions={unreadable}
        onDiscarded={handleDiscarded}
      />
      {readable ? (
        <WorkoutInProgressSection
          key={readable.id}
          db={db}
          session={readable}
          onDiscarded={() => handleDiscarded(recordKeyId(readable.id))}
        />
      ) : (
        <StartWorkoutSection
          db={db}
          noUnreadableSession={unreadable.length === 0}
        />
      )}
    </div>
  );
}
