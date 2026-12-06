/** `rest 90s`: always whole seconds, never converted to minutes. */
export function formatRestSeconds(restSec: number): string {
  return `rest ${restSec}s`;
}

/**
 * `Rest 90s`, the read-only rest line of a session section
 * (docs/features/session-edit-rest-on-demand.md): whole seconds, like
 * `formatRestSeconds`, but starting a line.
 */
export function formatSessionRest(restSec: number): string {
  return `Rest ${restSec}s`;
}
