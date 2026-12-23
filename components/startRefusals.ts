import type { StartRefusalStatus } from "@/lib/db/startWorkoutSession";
import { UNREADABLE_SESSION_MESSAGES } from "@/lib/domain/unreadableSessionMessages";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";

/** What the workout's row says for each way `Start` is refused. */
export const START_REFUSALS: Record<StartRefusalStatus, string> = {
  "unreadable-in-progress": UNREADABLE_SESSION_MESSAGES.startRefused,
  "workout-not-found": SESSION_MESSAGES.workoutGone,
  "unreadable-workout": SESSION_MESSAGES.unreadableWorkout,
  "missing-exercise": SESSION_MESSAGES.missingExercise,
  "unreadable-exercise": SESSION_MESSAGES.unreadableExercise,
};
