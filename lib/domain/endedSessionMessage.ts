import {
  sessionExpiryNoticeText,
  type SessionExpiryNotice,
} from "./sessionExpiryNotice";
import { SESSION_MESSAGES, type InProgressSession } from "./workoutSession";

export interface EndedSessionSituation {
  /** The undismissed expiry notice. */
  notice: SessionExpiryNotice | undefined;
  /** The session this screen was showing, if any. */
  shown: Pick<InProgressSession, "startedAt" | "workoutName"> | undefined;
  /** This window's finish or edit found it already ended. */
  refused: boolean;
}

/**
 * What `/session` shows with no session in progress, after the finish
 * summary (Feature Brief scope item 4, states 2 to 5). `undefined` stands for
 * state 5, which an unreadable record replaces.
 */
export function endedSessionMessage({
  notice,
  shown,
  refused,
}: EndedSessionSituation): string | undefined {
  // The notice holds no session id; its start time and name identify it.
  const aboutShown =
    notice !== undefined &&
    shown?.startedAt === notice.startedAt &&
    shown.workoutName === notice.workoutName;
  if (refused && !aboutShown) {
    return SESSION_MESSAGES.alreadyEnded;
  }
  return notice && sessionExpiryNoticeText(notice);
}
