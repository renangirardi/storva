import { z } from "zod";
import { workoutNameSchema } from "./workout";
import {
  inProgressSessionSchema,
  type InProgressSession,
} from "./workoutSession";

/** The only parts of an unreadable record that may be shown. */
export interface UnreadableSessionDetails {
  workoutName?: string;
  startedAt?: string;
}

export type ClassifiedInProgressRecord =
  | { readable: true; session: InProgressSession }
  | {
      readable: false;
      details: UnreadableSessionDetails;
      /** Schema paths such as `exercises.0.sets`; never stored values. */
      issuePaths: string[];
    };

const isoDateTimeSchema = z.iso
  .datetime({ offset: true, local: true })
  .refine((text) => !Number.isNaN(Date.parse(text)));

/** The safe details of any session record, whatever it holds (scope item 9a). */
export function safeSessionDetails(record: object): UnreadableSessionDetails {
  const name = workoutNameSchema.safeParse(
    "workoutName" in record ? record.workoutName : undefined,
  );
  const startedAt = isoDateTimeSchema.safeParse(
    "startedAt" in record ? record.startedAt : undefined,
  );
  return {
    ...(name.success && { workoutName: name.data }),
    ...(startedAt.success && { startedAt: startedAt.data }),
  };
}

/**
 * Tells a usable in-progress record from one that fails the session schema
 * (Feature Brief scope item 9a). Never throws, whatever the record holds.
 */
export function classifyInProgressRecord(
  record: object,
): ClassifiedInProgressRecord {
  const parsed = inProgressSessionSchema.safeParse(record);
  if (parsed.success) {
    return { readable: true, session: parsed.data };
  }
  return {
    readable: false,
    details: safeSessionDetails(record),
    issuePaths: [
      ...new Set(
        parsed.error.issues.map((issue) => issue.path.map(String).join(".")),
      ),
    ],
  };
}
