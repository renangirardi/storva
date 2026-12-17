import { vi } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { buildWorkoutSession } from "@/lib/domain/buildWorkoutSession";
import type { Exercise } from "@/lib/domain/exercise";
import { indexExercisesById } from "@/lib/domain/resolveWorkoutItems";
import type { Workout } from "@/lib/domain/workout";
import type {
  InProgressSession,
  SessionExercise,
  SessionSet,
} from "@/lib/domain/workoutSession";
import { durationExercise, fixtureId, loadExercise } from "./exerciseFixtures";
import { storedWorkout } from "./workoutFixtures";

/**
 * A time on the device's local calendar. Tests build every instant this way,
 * so the local-date rules hold whatever time zone the machine runs in.
 */
export function localTime(
  year: number,
  monthIndex: number,
  day: number,
  hours = 0,
  minutes = 0,
): Date {
  return new Date(year, monthIndex, day, hours, minutes);
}

/** 30 Nov 2026, 18:05 local: the Feature Brief's example start time. */
export const STARTED_AT = localTime(2026, 10, 30, 18, 5);
/** Later the same local day. */
export const SAME_DAY = localTime(2026, 10, 30, 21, 0);
/** The next local day: any in-progress session from STARTED_AT has expired. */
export const NEXT_DAY = localTime(2026, 11, 1, 9, 0);

/**
 * Fakes only `Date` (not timers or promises), for code that reads the clock
 * itself (`new Date()`). Call `vi.useRealTimers()` in `afterEach`.
 */
export function setDeviceClock(date: Date): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(date);
}

export interface PushDay {
  bench: Exercise;
  running: Exercise;
  workout: Workout;
}

/**
 * The Feature Brief's criterion 2 workout: `Bench press` (10 kg x 10, rest 90,
 * 3 planned sets) then `Running` (30:00, rest 60, 2 planned sets).
 */
export function pushDay(): PushDay {
  const bench = loadExercise("Bench press", {
    loadKg: 10,
    reps: 10,
    restSec: 90,
  });
  const running = durationExercise("Running", {
    durationSec: 1800,
    restSec: 60,
  });
  const workout = storedWorkout("Push day", [bench.id, running.id], {
    plannedSets: [3, 2],
  });
  return { bench, running, workout };
}

export async function seedPushDay(db: StorvaDatabase): Promise<PushDay> {
  const seeded = pushDay();
  await db.exercises.bulkAdd([seeded.bench, seeded.running]);
  await db.workouts.add(seeded.workout);
  return seeded;
}

/** An in-progress session of `workout`, built the way `Start` builds one. */
export function sessionOf(
  workout: Pick<Workout, "id" | "name" | "items">,
  exercises: readonly Exercise[],
  now: Date = STARTED_AT,
): InProgressSession {
  const built = buildWorkoutSession(workout, indexExercisesById(exercises), {
    now,
    generateId: fixtureId,
  });
  if (!built.ok) {
    throw new Error("The fixture workout references a missing exercise");
  }
  return built.session;
}

/** Push day seeded and started, as the session screen finds it. */
export async function seedPushDaySession(
  db: StorvaDatabase,
  now: Date = STARTED_AT,
): Promise<PushDay & { session: InProgressSession }> {
  const seeded = await seedPushDay(db);
  const session = sessionOf(
    seeded.workout,
    [seeded.bench, seeded.running],
    now,
  );
  await db.workoutSessions.add(session);
  return { ...seeded, session };
}

/** Sets without their generated ids, to compare the values alone. */
export function withoutIds(sets: readonly SessionSet[]): object[] {
  return sets.map((set) => {
    const copy: Partial<SessionSet> = { ...set };
    delete copy.id;
    return copy;
  });
}

/** An entry without its sets, to compare the snapshot fields alone. */
export function withoutSets(entry: SessionExercise): object {
  const copy: Partial<SessionExercise> = { ...entry };
  delete copy.sets;
  return copy;
}

/** A load set for a hand-built entry. */
export function loadSet(loadKg: number, reps: number, done = true): SessionSet {
  return { id: fixtureId(), kind: "load", loadKg, reps, done };
}

/** A duration set for a hand-built entry. */
export function durationSet(durationSec: number, done = true): SessionSet {
  return { id: fixtureId(), kind: "duration", durationSec, done };
}

/** Replaces one entry's sets (and optionally its rest) in a session. */
export function withEntry(
  session: InProgressSession,
  index: number,
  change: Partial<Pick<SessionExercise, "sets" | "restSec" | "done">>,
): InProgressSession {
  return {
    ...session,
    exercises: session.exercises.with(index, {
      ...session.exercises[index],
      ...change,
    }),
  };
}

/**
 * An in-progress record that fails the session schema, as only an import or
 * old data could leave. `extra` adds or overrides fields, `id` included.
 */
export function unreadableRecord(
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return { id: fixtureId(), status: "in-progress", ...extra };
}

/** Writes records whatever their shape: the typed table refuses them. */
export async function addRawSessions(
  db: StorvaDatabase,
  ...records: Record<string, unknown>[]
): Promise<void> {
  await db.table(db.workoutSessions.name).bulkAdd(records);
}

/**
 * Stores a new rest on one exercise of the stored session, as an edit made
 * outside the session screen (Edit exercise cannot reach a started session).
 */
export async function storeRestSec(
  db: StorvaDatabase,
  exerciseIndex: number,
  restSec: number,
): Promise<void> {
  const stored = await db.workoutSessions.toCollection().first();
  if (!stored || stored.status !== "in-progress") {
    throw new Error("No session in progress to change the rest of.");
  }
  await db.workoutSessions.put(withEntry(stored, exerciseIndex, { restSec }));
}

/** The load of the second Bench press set, a field the editor tests type into. */
export function secondLoad(record: InProgressSession): number | undefined {
  const set = record.exercises[0].sets[1];
  return set?.kind === "load" ? set.loadKg : undefined;
}

/** The session with the second Bench press set holding `loadKg`. */
export function withSecondLoad(session: InProgressSession, loadKg: number) {
  return withEntry(session, 0, {
    sets: session.exercises[0].sets.map((set, index) =>
      index === 1 ? { ...set, loadKg } : set,
    ),
  });
}

/** The session with Running's first set lasting `minutes` minutes. */
export function withRunningMinutes(
  session: InProgressSession,
  minutes: number,
) {
  return withEntry(session, 1, {
    sets: session.exercises[1].sets.map((set, index) =>
      index === 0 ? { ...set, durationSec: minutes * 60 } : set,
    ),
  });
}
