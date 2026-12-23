"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useFocusAfterDiscard } from "@/hooks/useFocusAfterDiscard";
import { useInProgressSession } from "@/hooks/useInProgressSession";
import { useSessionExpiryCheck } from "@/hooks/useSessionExpiryCheck";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { spacing } from "@/styles/tokens";
import HomeUnreadableWorkouts from "./HomeUnreadableWorkouts";
import StartWorkoutSection from "./StartWorkoutSection";
import UnreadableSessionSections from "./UnreadableSessionSections";
import WorkoutInProgressSection from "./WorkoutInProgressSection";

/**
 * Home's session area: `Workout in progress` while a session runs, `Start a
 * workout` otherwise, following the database live. It waits for its own
 * expiry check, so a session from an earlier day is never offered. Sessions that
 * can't be read come first (scope item 9a), and unreadable workouts go between
 * the session in progress and `Start a workout`.
 */
export default function HomeSessionSection() {
  const { db } = useAppShell();
  const checked = useSessionExpiryCheck(db);
  const session = useInProgressSession(db);

  const { sectionsRef, handleDiscarded } = useFocusAfterDiscard(session);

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
      ) : null}
      <HomeUnreadableWorkouts
        db={db}
        noSessionLeft={!readable && unreadable.length === 0}
      />
      {readable ? null : (
        <StartWorkoutSection
          db={db}
          noUnreadableSession={unreadable.length === 0}
        />
      )}
    </div>
  );
}
