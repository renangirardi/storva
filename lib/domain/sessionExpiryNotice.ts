import { z } from "zod";
import { formatSessionDate } from "./formatSessionDate";

/**
 * What Home tells the developer after a session expired (Feature Brief scope
 * item 9). Kept in `meta`, so it is device-local and never exported.
 */
export const sessionExpiryNoticeSchema = z.object({
  outcome: z.enum(["finished", "discarded"]),
  workoutName: z.string(),
  startedAt: z.iso.datetime(),
});

export type SessionExpiryNotice = z.infer<typeof sessionExpiryNoticeSchema>;

export function sessionExpiryNoticeText(notice: SessionExpiryNotice): string {
  const date = formatSessionDate(new Date(notice.startedAt));
  const workout = `Your "${notice.workoutName}" workout from ${date}`;
  if (notice.outcome === "finished") {
    return `${workout} was finished automatically because the day changed. Exercise defaults were updated from the sets marked done.`;
  }
  return `${workout} was discarded automatically because the day changed and no set was marked done.`;
}
