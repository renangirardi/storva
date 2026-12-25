import Dexie from "dexie";
import { StorvaDatabase, type Clock } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import type { ExerciseDeleteBlockers } from "@/lib/domain/exerciseDeleteBlockers";
import type { ExerciseFormValues } from "@/lib/domain/validateExerciseForm";

export const FIXTURE_CREATED_AT = "2026-01-01T10:00:00.000Z";

/** Frozen, so no test can change it for the tests after it. */
export const NO_DELETE_BLOCKERS: ExerciseDeleteBlockers = Object.freeze({
  workoutNames: Object.freeze([]),
  inProgressSession: false,
});

/** RFC 4122 shape, any version; what a stored `id` must look like. */
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A muscle group id the valid form fixtures below have checked. */
export const FIXTURE_MUSCLE_GROUP_ID = "00000000-0000-4000-8000-00000000fff1";

let fixtureCount = 0;

/** A deterministic, schema-valid UUID for seeded records. */
export function fixtureId(): string {
  fixtureCount += 1;
  return `00000000-0000-4000-8000-${String(fixtureCount).padStart(12, "0")}`;
}

/**
 * A stored load-based exercise. Every option has a valid default, so a test
 * only spells out the value it is actually about.
 */
export function loadExercise(
  name: string,
  {
    loadKg = 10,
    reps = 10,
    restSec = 90,
    id = fixtureId(),
    muscleGroupIds,
  }: {
    loadKg?: number;
    reps?: number;
    restSec?: number;
    id?: string;
    muscleGroupIds?: string[];
  } = {},
): Exercise {
  return {
    id,
    name,
    measurement: { kind: "load", defaultLoadKg: loadKg, defaultReps: reps },
    defaultRestSec: restSec,
    ...(muscleGroupIds && { muscleGroupIds }),
    createdAt: FIXTURE_CREATED_AT,
    updatedAt: FIXTURE_CREATED_AT,
  };
}

/**
 * A stored duration-based exercise, with valid defaults for the same reason
 * as `loadExercise`.
 */
export function durationExercise(
  name: string,
  {
    durationSec = 1800,
    restSec = 60,
    id = fixtureId(),
    muscleGroupIds,
  }: {
    durationSec?: number;
    restSec?: number;
    id?: string;
    muscleGroupIds?: string[];
  } = {},
): Exercise {
  return {
    id,
    name,
    measurement: { kind: "duration", defaultDurationSec: durationSec },
    defaultRestSec: restSec,
    ...(muscleGroupIds && { muscleGroupIds }),
    createdAt: FIXTURE_CREATED_AT,
    updatedAt: FIXTURE_CREATED_AT,
  };
}

/** A valid load-based create-form state (one muscle group checked); override the field under test. */
export function validLoadFormValues(
  overrides: Partial<ExerciseFormValues> = {},
): ExerciseFormValues {
  return {
    name: "Bench press",
    kind: "load",
    load: "10",
    reps: "10",
    durationMinutes: "",
    durationSeconds: "",
    rest: "90",
    muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
    ...overrides,
  };
}

/** A valid duration-based create-form state; override the field under test. */
export function validDurationFormValues(
  overrides: Partial<ExerciseFormValues> = {},
): ExerciseFormValues {
  return {
    name: "Running",
    kind: "duration",
    load: "",
    reps: "",
    durationMinutes: "30",
    durationSeconds: "0",
    rest: "60",
    muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
    ...overrides,
  };
}

/**
 * One fake-indexeddb database per test: `open()` hands it out and
 * `dispose()` (call it in `afterEach`) closes and deletes it.
 */
export function testDatabaseFactory(name: string) {
  let current: StorvaDatabase | undefined;
  return {
    open(clock?: Clock): StorvaDatabase {
      current = new StorvaDatabase({ name, clock });
      return current;
    },
    async dispose(): Promise<void> {
      // A test that never awaited the database leaves its first open (which
      // seeds the default muscle groups) running; closing now would abort
      // that version change and surface as an unhandled rejection.
      await current?.open().catch(() => undefined);
      current?.close();
      current = undefined;
      await Dexie.delete(name);
    },
  };
}

/** A valid `workouts` record using `exerciseIds`; every id must be a UUID. */
export function workoutRecord(
  id: string,
  name: string,
  exerciseIds: readonly string[],
) {
  return {
    id,
    name,
    items: exerciseIds.map((exerciseId) => ({
      id: fixtureId(),
      exerciseId,
      plannedSets: 3,
    })),
    createdAt: FIXTURE_CREATED_AT,
    updatedAt: FIXTURE_CREATED_AT,
  } as never;
}

/** A `workout_sessions` record with only the fields this feature reads. */
export function sessionRecord(
  id: string,
  status: string,
  exerciseIds: readonly string[],
) {
  return { id, status, exerciseIds: [...exerciseIds] } as never;
}

/** The `id` of a seeded default muscle group (`Peito` unless named). */
export async function seededGroupId(
  db: StorvaDatabase,
  name = "Peito",
): Promise<string> {
  const group = (await db.muscleGroups.toArray()).find((g) => g.name === name);
  if (!group) {
    throw new Error(`No seeded muscle group named ${name}`);
  }
  return group.id;
}

/** What Dexie rejects with when storage is full. */
export function quotaError(): Error {
  return Object.assign(new Error("Quota exceeded"), {
    name: "QuotaExceededError",
  });
}
