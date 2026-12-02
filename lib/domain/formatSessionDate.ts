// Fixed English abbreviations, not `Intl`: the text must read the same on
// every device whatever its locale (Code Style Guild, "Language").
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** `30 Nov 2026`, in device-local time. */
export function formatSessionDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `30 Nov 2026, 18:05`, in device-local time with a 24-hour clock. */
export function formatSessionDateTime(date: Date): string {
  return `${formatSessionDate(date)}, ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** Home's `Started 30 Nov 2026, 18:05` line for an ISO 8601 `startedAt`. */
export function formatSessionStarted(startedAt: string): string {
  return `Started ${formatSessionDateTime(new Date(startedAt))}`;
}
