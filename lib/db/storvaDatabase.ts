import Dexie, { type Table } from "dexie";
import type { Exercise } from "@/lib/domain/exercise";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import type { Workout } from "@/lib/domain/workout";
import type { WorkoutSession } from "@/lib/domain/workoutSession";
import { seedDefaultMuscleGroups } from "./seedDefaultMuscleGroups";

export const DATABASE_NAME = "storva";

/**
 * Fields every record in a data store carries. Domain record types (Zod
 * schemas in /lib/domain) extend this once each feature defines them.
 * Timestamps are ISO 8601 strings.
 */
export interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
}

/** Device-local key-value state. Never exported or replaced by an import. */
export interface MetaEntry {
  key: string;
  value: unknown;
}

/**
 * What a write passes in: the timestamp hooks below fill `createdAt` and
 * `updatedAt` when they are absent.
 */
export type Insertable<T extends StoredRecord> = Omit<
  T,
  "createdAt" | "updatedAt"
> &
  Partial<Pick<T, "createdAt" | "updatedAt">>;

export type Clock = () => Date;

export interface StorvaDatabaseOptions {
  name?: string;
  clock?: Clock;
}

/**
 * Append-only version history: this IS the committed migration history (ADR
 * 0001). Never edit a `version(n)` block once it has shipped; add `n + 1`
 * with an `.upgrade()` and an upgrade test instead.
 */
function declareVersions(db: Dexie): void {
  db.version(1).stores({
    exercises: "id",
    workouts: "id",
    workout_sessions: "id, startedAt, *exerciseIds",
    meta: "key",
  });
  // Adds `muscle_groups` and seeds the default groups once: `populate` for a
  // database created fresh at version 2, `upgrade` for one coming from
  // version 1. Both run inside the version-change transaction, so a failed
  // open leaves nothing seeded. The table's `creating` hook (installed by the
  // constructor) stamps the timestamps.
  db.version(2)
    .stores({ muscle_groups: "id" })
    .upgrade((transaction) =>
      seedDefaultMuscleGroups(transaction.table("muscle_groups")),
    );
  db.on("populate", (transaction) =>
    seedDefaultMuscleGroups(transaction.table("muscle_groups")),
  );
}

function installTimestampHooks<T extends StoredRecord>(
  table: Table<T, string, Insertable<T>>,
  clock: Clock,
): void {
  table.hook("creating", (_primaryKey, record) => {
    const now = clock().toISOString();
    // Only filled when absent: an import must restore a record's original
    // timestamps so an export/import round trip is lossless.
    record.createdAt ??= now;
    record.updatedAt ??= now;
  });
  table.hook("updating", () => ({ updatedAt: clock().toISOString() }));
}

export class StorvaDatabase extends Dexie {
  readonly exercises: Table<Exercise, string, Insertable<Exercise>>;
  readonly workouts: Table<Workout, string, Insertable<Workout>>;
  readonly workoutSessions: Table<
    WorkoutSession,
    string,
    Insertable<WorkoutSession>
  >;
  readonly muscleGroups: Table<MuscleGroup, string, Insertable<MuscleGroup>>;
  readonly meta: Table<MetaEntry, string>;

  constructor({
    name = DATABASE_NAME,
    clock = () => new Date(),
  }: StorvaDatabaseOptions = {}) {
    super(name);
    declareVersions(this);

    this.exercises = this.table("exercises");
    this.workouts = this.table("workouts");
    this.workoutSessions = this.table("workout_sessions");
    this.muscleGroups = this.table("muscle_groups");
    this.meta = this.table("meta");

    installTimestampHooks(this.exercises, clock);
    installTimestampHooks(this.workouts, clock);
    installTimestampHooks(this.workoutSessions, clock);
    installTimestampHooks(this.muscleGroups, clock);
  }
}
