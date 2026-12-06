import {
  applySessionEdit,
  type SessionEdit,
} from "@/lib/domain/applySessionEdit";
import {
  inProgressSessionSchema,
  type SessionExercise,
} from "@/lib/domain/workoutSession";
import { isInProgressSession } from "./hasInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

export type EditWorkoutSessionResult =
  { status: "saved" } | { status: "unchanged" } | { status: "not-in-progress" };

/** As `EditWorkoutSessionResult`, with the exercises as written when saved. */
export type StoredSessionEditResult =
  | { status: "saved"; exercises: SessionExercise[] }
  | { status: "unchanged" }
  | { status: "not-in-progress" };

export interface EditWorkoutSessionOptions {
  generateId?: () => string;
}

/**
 * Applies one screen change to the session (Feature Brief scope item 7). The
 * record is read fresh inside the write transaction and only the edited part
 * changes, so edits from two windows to different fields never overwrite each
 * other. The result is validated with the session schema (throwing a
 * `ZodError` if invalid) before it is written. `unchanged` means the edit no
 * longer applies, for example to a set another window removed.
 */
export async function editWorkoutSession(
  db: StorvaDatabase,
  sessionId: string,
  edit: SessionEdit,
  options: EditWorkoutSessionOptions = {},
): Promise<EditWorkoutSessionResult> {
  const result = await storeSessionEdit(db, sessionId, edit, options);
  return result.status === "saved" ? { status: "saved" } : result;
}

/**
 * `editWorkoutSession`, also returning the exercises it wrote, so a screen
 * action can tell what its own write stored
 * (docs/features/session-scroll-to-next-exercise.md, open question 7).
 */
export async function storeSessionEdit(
  db: StorvaDatabase,
  sessionId: string,
  edit: SessionEdit,
  { generateId = () => crypto.randomUUID() }: EditWorkoutSessionOptions = {},
): Promise<StoredSessionEditResult> {
  return db.transaction("rw", db.workoutSessions, async () => {
    const record = await db.workoutSessions.get(sessionId);
    if (!record || !isInProgressSession(record)) {
      return { status: "not-in-progress" } as const;
    }
    const current = inProgressSessionSchema.parse(record);
    const next = applySessionEdit(current, edit, generateId);
    if (!next) {
      return { status: "unchanged" } as const;
    }
    const valid = inProgressSessionSchema.parse(next);
    await db.workoutSessions.update(sessionId, { exercises: valid.exercises });
    return { status: "saved", exercises: valid.exercises } as const;
  });
}
