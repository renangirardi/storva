const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * `smooth`, or `auto` when the user asks for reduced motion or the browser
 * cannot say (docs/features/session-scroll-to-next-exercise.md, Scope item 4).
 * Read on every call, so a setting changed mid-session applies to the next
 * scroll.
 */
export function preferredScrollBehavior(
  win: Partial<Pick<Window, "matchMedia">> | undefined = globalThis.window,
): ScrollBehavior {
  if (typeof win?.matchMedia !== "function") {
    return "auto";
  }
  return win.matchMedia(REDUCED_MOTION_QUERY).matches ? "auto" : "smooth";
}
