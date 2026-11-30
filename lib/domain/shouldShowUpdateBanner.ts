/**
 * Whether a workout session is running, as far as this window can tell.
 * - `unknown`: the database is still opening, or the check failed.
 * - `unavailable`: the database is blocked (newer version, open failure,
 *   upgraded elsewhere), so the check cannot run at all.
 */
export type SessionActivity =
  "unknown" | "in-progress" | "idle" | "unavailable";

export interface UpdateBannerInput {
  updateWaiting: boolean;
  /** `Later` was tapped during this app run. */
  dismissed: boolean;
  sessionActivity: SessionActivity;
}

/**
 * The banner is still allowed when the database is unavailable: after a
 * rollback, the update is the only way out of the newer-version block.
 */
export function shouldShowUpdateBanner({
  updateWaiting,
  dismissed,
  sessionActivity,
}: UpdateBannerInput): boolean {
  if (!updateWaiting || dismissed) {
    return false;
  }
  return sessionActivity === "idle" || sessionActivity === "unavailable";
}
