import Dexie, { type Table } from "dexie";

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
}

function installTimestampHooks(
  table: Table<StoredRecord, string>,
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
  readonly exercises: Table<StoredRecord, string>;
  readonly workouts: Table<StoredRecord, string>;
  readonly workoutSessions: Table<StoredRecord, string>;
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
    this.meta = this.table("meta");

    for (const table of [this.exercises, this.workouts, this.workoutSessions]) {
      installTimestampHooks(table, clock);
    }
  }
}
