import { buildWorkoutSession } from "@/lib/domain/buildWorkoutSession";
import type { Exercise } from "@/lib/domain/exercise";
import { indexExercisesById } from "@/lib/domain/resolveWorkoutItems";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { checkStoredExercise } from "./getExercise";
import { getInProgressSessions } from "./getInProgressSessions";
import type { StorvaDatabase } from "./storvaDatabase";

export type StartWorkoutSessionResult =
  | { status: "started"; session: InProgressSession }
  | { status: "already-in-progress"; session: InProgressSession }
  | { status: "unreadable-in-progress" }
  | { status: "workout-not-found" }
  | { status: "missing-exercise" }
  | { status: "unreadable-exercise" };

export type StartRefusalStatus = Exclude<
  StartWorkoutSessionResult["status"],
  "started" | "already-in-progress"
>;

export interface StartWorkoutSessionOptions {
  generateId?: () => string;
}

/**
 * Starts a session of `workoutId` (Feature Brief scope item 2). The checks
 * (no session in progress, the workout exists, every exercise exists and can
 * be read) and the write share one transaction over all three stores, so two
 * taps, or two windows, can never start two sessions. After this, the session
 * never reads the workout again.
 */
export async function startWorkoutSession(
  db: StorvaDatabase,
  workoutId: string,
  now: Date,
  { generateId = () => crypto.randomUUID() }: StartWorkoutSessionOptions = {},
): Promise<StartWorkoutSessionResult> {
  return db.transaction(
    "rw",
    [db.workouts, db.exercises, db.workoutSessions],
    async () => {
      const { readable, unreadable } = await getInProgressSessions(db);
      if (readable) {
        return { status: "already-in-progress", session: readable } as const;
      }
      if (unreadable.length > 0) {
        return { status: "unreadable-in-progress" } as const;
      }
      const workout = await db.workouts.get(workoutId);
      if (!workout) {
        return { status: "workout-not-found" } as const;
      }
      const records = await db.exercises.bulkGet(
        workout.items.map((item) => item.exerciseId),
      );
      // Every record is checked, so that each unreadable one is logged.
      const states = records.map((record) => {
        if (!record) {
          return "missing";
        }
        return checkStoredExercise(record).readable ? "readable" : "unreadable";
      });
      // The first unusable exercise, in workout order, picks the refusal; a
      // missing one is left for `buildWorkoutSession` to report.
      const firstUnusable = states.find((state) => state !== "readable");
      if (firstUnusable === "unreadable") {
        return { status: "unreadable-exercise" } as const;
      }
      const built = buildWorkoutSession(
        workout,
        indexExercisesById(
          records.filter((record): record is Exercise => !!record),
        ),
        { now, generateId },
      );
      if (!built.ok) {
        return { status: "missing-exercise" } as const;
      }
      await db.workoutSessions.add(built.session);
      return { status: "started", session: built.session } as const;
    },
  );
}
