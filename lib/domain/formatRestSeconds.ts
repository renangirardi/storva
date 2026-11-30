/** `rest 90s`: always whole seconds, never converted to minutes. */
export function formatRestSeconds(restSec: number): string {
  return `rest ${restSec}s`;
}
