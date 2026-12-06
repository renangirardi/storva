import type { SessionFieldInput } from "@/lib/domain/parseSessionField";
import type { DraftToSave } from "@/lib/domain/sessionDrafts";
import {
  editWorkoutSession,
  type EditWorkoutSessionResult,
} from "./editWorkoutSession";
import type { StorvaDatabase } from "./storvaDatabase";

export interface DraftAttempts {
  /** Whether this typed value has a write running or done. */
  has: (input: SessionFieldInput) => boolean;
  attempt: (draft: DraftToSave) => Promise<EditWorkoutSessionResult>;
}

/**
 * The draft writes of one session editor (ADR 0005). Saving one typed value
 * twice (a blur, then the tap that caused it) would be a second write, so
 * later save points join the first attempt. A failed attempt is forgotten,
 * so the next save point tries again.
 */
export function createDraftAttempts(
  db: StorvaDatabase,
  sessionId: string,
): DraftAttempts {
  const attempts = new Map<
    SessionFieldInput,
    Promise<EditWorkoutSessionResult>
  >();
  return {
    has: (input) => attempts.has(input),
    attempt({ input, edit }) {
      let running = attempts.get(input);
      if (!running) {
        running = editWorkoutSession(db, sessionId, edit);
        attempts.set(input, running);
        running.catch(() => attempts.delete(input));
      }
      return running;
    },
  };
}
