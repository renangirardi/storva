export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

export interface UpdateCheckInput {
  online: boolean;
  now: Date;
  /** `null` until the first check of this app run. */
  lastCheckAt: Date | null;
}

export function shouldCheckForUpdate({
  online,
  now,
  lastCheckAt,
}: UpdateCheckInput): boolean {
  if (!online) {
    return false;
  }
  if (lastCheckAt === null) {
    return true;
  }
  const elapsedMs = now.getTime() - lastCheckAt.getTime();
  // A device clock set backwards would otherwise suppress checks until it
  // catches up with the last check time.
  return elapsedMs < 0 || elapsedMs >= UPDATE_CHECK_INTERVAL_MS;
}
