function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * `m:ss` under an hour (`0:45`, `30:00`), `h:mm:ss` from an hour up
 * (`1:05:00`). Expects a whole, non-negative number of seconds.
 */
export function formatSeconds(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
  }
  return `${minutes}:${twoDigits(seconds)}`;
}
