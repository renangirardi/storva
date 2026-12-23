import { afterEach, describe, expect, it, vi } from "vitest";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  addRawExercises,
  damageExercise,
  seedDoneSession,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { listExercises, readExerciseLibrary } from "./listExercises";

const databases = testDatabaseFactory("storva-list-exercises-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

/** Each logged line, parsed. */
function warnings(): unknown[] {
  return vi
    .mocked(console.warn)
    .mock.calls.map((call) => JSON.parse(String(call[0])));
}

describe("listExercises", () => {
  it("returns an empty list when there are no exercises", async () => {
    expect(await listExercises(databases.open())).toEqual([]);
  });

  it("returns every exercise sorted A-Z ignoring case (criterion 3)", async () => {
    const db = databases.open();
    await db.exercises.bulkAdd([
      loadExercise("Squat"),
      durationExercise("Running"),
      loadExercise("bench press"),
    ]);

    const names = (await listExercises(db)).map((exercise) => exercise.name);

    expect(names).toEqual(["bench press", "Running", "Squat"]);
  });

  it("returns the full stored records", async () => {
    const db = databases.open();
    const running = durationExercise("Running");
    await db.exercises.add(running);

    expect(await listExercises(db)).toEqual([running]);
  });
});

describe("readExerciseLibrary (unreadable-exercise-list criteria 2 and 6)", () => {
  it("keeps unreadable records out of the readable ones, named first", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const squat = loadExercise("Squat");
    const bench = loadExercise("Bench press");
    const unnamed = { ...loadExercise("Curl"), name: {} };
    await addRawExercises(db, squat, withNullMeasurement(bench), unnamed);

    const library = await readExerciseLibrary(db);

    expect(library).toEqual({
      readable: [squat],
      unreadable: [
        { key: bench.id, name: "Bench press" },
        { key: unnamed.id, name: undefined },
      ],
    });
    expect(await listExercises(db)).toEqual([squat]);
  });

  it("orders unnamed and tied ones by primary key, whatever the write order", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const broken = (id: unknown, name?: string) => ({ id, name });
    await addRawExercises(
      db,
      broken(["z"]),
      broken("b", "Squat"),
      broken("5"),
      broken(5),
      broken("a", "Squat"),
    );

    const { unreadable } = await readExerciseLibrary(db);

    expect(unreadable.map(({ key }) => key)).toEqual(["a", "b", 5, "5", ["z"]]);
  });

  it("rejects on a database error instead of calling records unreadable", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    await db.exercises.add(loadExercise("Squat"));
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    await expect(readExerciseLibrary(db)).rejects.toThrow("Read failed");
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("logs one warn per unreadable exercise, with schema paths only", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await addRawExercises(db, withNullMeasurement(bench));

    await readExerciseLibrary(db);
    await readExerciseLibrary(db);

    expect(warnings()).toEqual([
      {
        timestamp: expect.any(String),
        level: "warn",
        message: "Exercise can't be read",
        context: { issuePaths: ["measurement"] },
      },
    ]);
    const line = String(vi.mocked(console.warn).mock.calls[0][0]);
    expect(line).not.toContain("Bench");
    expect(line).not.toContain(bench.id);
  });

  it("logs nothing for a record damaged only in its muscle groups", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    await addRawExercises(db, {
      ...loadExercise("Squat"),
      muscleGroupIds: "Peito",
    });

    await readExerciseLibrary(db);

    expect(console.warn).not.toHaveBeenCalled();
  });

  it("shares that log with a finish that skips the same exercise", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const { bench, session } = await seedDoneSession(db);
    await damageExercise(db, bench.id, { measurement: null });
    await readExerciseLibrary(db);
    await readExerciseLibrary(db);

    const result = await finishWorkoutSession(db, session.id, new Date());

    expect(result).toMatchObject({
      outcomes: [{ status: "unreadable-exercise" }, { status: "updated" }],
    });
    expect(warnings()).toEqual([
      expect.objectContaining({
        message: "Exercise can't be read",
        context: { issuePaths: ["measurement"] },
      }),
    ]);
  });
});
