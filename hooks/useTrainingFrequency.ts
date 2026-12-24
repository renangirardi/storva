"use client";

import { useCallback } from "react";
import { readTrainingFrequencyInputs } from "@/lib/db/readTrainingFrequencyInputs";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  computeLoadIncrease,
  type LoadIncrease,
} from "@/lib/domain/loadIncrease";
import {
  computeTrainingFrequency,
  type TrainingFrequency,
} from "@/lib/domain/trainingFrequency";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

export interface ProgressFigures extends TrainingFrequency {
  /** Readable finished sessions exist, in the window or not. */
  hasFinished: boolean;
  unreadable: number;
  /** Muscle groups that can't be read, linked to an exercise or not. */
  unreadableGroups: number;
  /** Load increase over the last 12 weeks (progress-load-increase). */
  load: LoadIncrease;
}

/**
 * The training frequency, recomputed when sessions, exercises or muscle
 * groups change. `now` is taken at each run; it must be stable.
 */
export function useTrainingFrequency(
  db: StorvaDatabase | null,
  now: () => number = Date.now,
): LiveQueryState<ProgressFigures> {
  const querier = useCallback(async (): Promise<ProgressFigures> => {
    if (!db) {
      throw new Error("No database");
    }
    const records = await readTrainingFrequencyInputs(db);
    const at = now();
    return {
      ...computeTrainingFrequency({ ...records, now: at }),
      load: computeLoadIncrease({ ...records, now: at }),
      hasFinished: records.sessions.length > 0,
      unreadable: records.unreadable,
      unreadableGroups: records.unreadableGroups,
    };
  }, [db, now]);
  return useLiveQuery(db ? querier : null);
}
