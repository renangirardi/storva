function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * `storva-backup-YYYY-MM-DD.json`, the date of `exportedAt` in device-local
 * time, like every date the app shows.
 */
export function backupFileName(exportedAt: string): string {
  const date = new Date(exportedAt);
  const day = [
    date.getFullYear(),
    twoDigits(date.getMonth() + 1),
    twoDigits(date.getDate()),
  ].join("-");
  return `storva-backup-${day}.json`;
}
