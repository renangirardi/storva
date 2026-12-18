"use client";

import { useCallback } from "react";
import { readTrainingFrequencyInputs } from "@/lib/db/readTrainingFrequencyInputs";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  computeTrainingFrequency,
  type TrainingFrequency,
} from "@/lib/domain/trainingFrequency";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

export interface ProgressFigures extends TrainingFrequency {
  /** Readable finished sessions exist, in the window or not. */
  hasFinished: boolean;
  unreadable: number;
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
    return {
      ...computeTrainingFrequency({ ...records, now: now() }),
      hasFinished: records.sessions.length > 0,
      unreadable: records.unreadable,
    };
  }, [db, now]);
  return useLiveQuery(db ? querier : null);
}
