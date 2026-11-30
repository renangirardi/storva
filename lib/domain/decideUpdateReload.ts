import type { SessionActivity } from "./shouldShowUpdateBanner";

export type UpdateReloadDecision = "activate" | "hide";

/**
 * Decides what a `Reload` tap does, given a session check made at tap time.
 * Anything other than a confirmed idle session (or a blocked database, where
 * the check cannot run) hides the banner instead of interrupting a workout.
 */
export function decideUpdateReload(
  sessionActivity: SessionActivity,
): UpdateReloadDecision {
  return sessionActivity === "idle" || sessionActivity === "unavailable"
    ? "activate"
    : "hide";
}
