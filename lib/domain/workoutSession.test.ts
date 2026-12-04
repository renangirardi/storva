import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import {
  durationSet,
  loadSet,
  pushDay,
  sessionOf,
  withEntry,
} from "@/testing/sessionFixtures";
import {
  finishedSessionSchema,
  inProgressSessionSchema,
  workoutSessionSchema,
  type InProgressSession,
} from "./workoutSession";

function started(): InProgressSession {
  const { bench, running, workout } = pushDay();
  return sessionOf(workout, [bench, running]);
}

function finished(session = started()) {
  return {
    ...session,
    status: "finished" as const,
    finishedAt: "2026-11-30T21:00:00.000Z",
  };
}

function accepts(value: unknown): boolean {
  return workoutSessionSchema.safeParse(value).success;
}

describe("workoutSessionSchema (criterion 20)", () => {
  it("accepts an in-progress session built from a workout", () => {
    expect(accepts(started())).toBe(true);
  });

  it("accepts a finished session with finishedAt", () => {
    expect(accepts(finished())).toBe(true);
  });

  it("accepts a finishedAt earlier than startedAt (clock set back)", () => {
    expect(
      accepts({ ...finished(), finishedAt: "2020-01-01T00:00:00.000Z" }),
    ).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(accepts({ ...started(), status: "paused" })).toBe(false);
  });

  it("rejects a finished session without finishedAt", () => {
    const noFinishedAt: Partial<ReturnType<typeof finished>> = finished();
    delete noFinishedAt.finishedAt;

    expect(accepts(noFinishedAt)).toBe(false);
  });

  it("rejects an in-progress session with finishedAt", () => {
    expect(
      accepts({ ...started(), finishedAt: "2026-11-30T21:00:00.000Z" }),
    ).toBe(false);
  });

  it.each([0, 31])("rejects %i entries", (count) => {
    const session = started();
    const entry = session.exercises[0];
    const exercises = Array.from({ length: count }, () => ({
      ...entry,
      exerciseId: fixtureId(),
    }));

    expect(
      accepts({
        ...session,
        exercises,
        exerciseIds: exercises.map((e) => e.exerciseId),
      }),
    ).toBe(false);
  });

  it("accepts 30 entries", () => {
    const session = started();
    const entry = session.exercises[0];
    const exercises = Array.from({ length: 30 }, () => ({
      ...entry,
      exerciseId: fixtureId(),
    }));

    expect(
      accepts({
        ...session,
        exercises,
        exerciseIds: exercises.map((e) => e.exerciseId),
      }),
    ).toBe(true);
  });

  it.each([0, 21])("rejects an entry with %i sets", (count) => {
    const sets = Array.from({ length: count }, () => loadSet(10, 10, false));

    expect(accepts(withEntry(started(), 0, { sets }))).toBe(false);
  });

  it.each([1, 20])("accepts an entry with %i sets", (count) => {
    const sets = Array.from({ length: count }, () => loadSet(10, 10, false));

    expect(accepts(withEntry(started(), 0, { sets }))).toBe(true);
  });

  it("rejects a set whose kind differs from its entry's measurementKind", () => {
    expect(accepts(withEntry(started(), 0, { sets: [durationSet(60)] }))).toBe(
      false,
    );
  });

  it.each([
    ["in another order", (ids: string[]) => [...ids].reverse()],
    ["missing one", (ids: string[]) => ids.slice(1)],
    ["with an extra id", (ids: string[]) => [...ids, fixtureId()]],
  ])("rejects exerciseIds %s", (_label, change) => {
    const session = started();

    expect(
      accepts({ ...session, exerciseIds: change(session.exerciseIds) }),
    ).toBe(false);
  });

  it("rejects the same exercise twice", () => {
    const session = started();
    const twice = [session.exercises[0], session.exercises[0]];

    expect(
      accepts({
        ...session,
        exercises: twice,
        exerciseIds: twice.map((e) => e.exerciseId),
      }),
    ).toBe(false);
  });

  it.each<[string, Parameters<typeof loadSet>]>([
    ["load -1", [-1, 10]],
    ["load 500.25", [500.25, 10]],
    ["load 10.1", [10.1, 10]],
    ["reps 0", [10, 0]],
    ["reps 101", [10, 101]],
    ["reps 8.5", [10, 8.5]],
  ])("rejects a set with %s", (_label, [loadKg, reps]) => {
    expect(
      accepts(withEntry(started(), 0, { sets: [loadSet(loadKg, reps)] })),
    ).toBe(false);
  });

  it.each([0, 14401, 1.5])("rejects a duration of %s seconds", (seconds) => {
    expect(
      accepts(withEntry(started(), 1, { sets: [durationSet(seconds)] })),
    ).toBe(false);
  });

  it.each([-1, 1801, 90.5])("rejects a rest of %s", (restSec) => {
    expect(accepts(withEntry(started(), 0, { restSec }))).toBe(false);
  });

  it.each([0, 21, 2.5])("rejects plannedSets %s", (plannedSets) => {
    const session = started();

    expect(
      accepts({
        ...session,
        exercises: session.exercises.with(0, {
          ...session.exercises[0],
          plannedSets,
        }),
      }),
    ).toBe(false);
  });

  it.each([
    ["load 0 and 500, reps 1 and 100", 0, [loadSet(0, 1), loadSet(500, 100)]],
  ] as const)("accepts the boundary values %s", (_label, index, sets) => {
    expect(accepts(withEntry(started(), index, { sets: [...sets] }))).toBe(
      true,
    );
  });

  it("accepts durations of 0:01 and 4:00:00 and rests of 0 and 1800", () => {
    const session = withEntry(
      withEntry(started(), 1, {
        sets: [durationSet(1), durationSet(14400)],
        restSec: 0,
      }),
      0,
      { restSec: 1800 },
    );

    expect(accepts(session)).toBe(true);
  });

  it("rejects a set id that is not a UUID", () => {
    expect(
      accepts(
        withEntry(started(), 0, {
          sets: [{ ...loadSet(10, 10), id: "set-1" }],
        }),
      ),
    ).toBe(false);
  });
});

describe("-0 normalisation (criterion 21)", () => {
  it("stores -0 load and rest as 0", () => {
    const session = withEntry(
      withEntry(started(), 0, {
        sets: [{ ...loadSet(-0, 10) }],
        restSec: -0,
      }),
      1,
      { restSec: -0 },
    );

    const parsed = inProgressSessionSchema.parse(session);

    const load = parsed.exercises[0].sets[0];
    expect(load.kind === "load" && Object.is(load.loadKg, 0)).toBe(true);
    expect(Object.is(parsed.exercises[0].restSec, 0)).toBe(true);
    expect(Object.is(parsed.exercises[1].restSec, 0)).toBe(true);
  });

  it.each([
    ["reps", withEntry(started(), 0, { sets: [loadSet(10, -0)] })],
    ["duration", withEntry(started(), 1, { sets: [durationSet(-0)] })],
  ])("refuses -0 %s, which are below the minimum", (_label, session) => {
    expect(inProgressSessionSchema.safeParse(session).success).toBe(false);
  });
});

describe("inProgressSessionSchema", () => {
  it("refuses a finished session", () => {
    expect(inProgressSessionSchema.safeParse(finished()).success).toBe(false);
  });

  it("refuses mismatched exerciseIds", () => {
    const session = started();

    expect(
      inProgressSessionSchema.safeParse({
        ...session,
        exerciseIds: [...session.exerciseIds].reverse(),
      }).success,
    ).toBe(false);
  });
});

describe("finishedBy (workout-history criteria 24 and 25)", () => {
  it.each(["finish", "expiry"] as const)(
    "accepts a finished session finished by %s",
    (finishedBy) => {
      expect(accepts({ ...finished(), finishedBy })).toBe(true);
      expect(
        finishedSessionSchema.safeParse({ ...finished(), finishedBy }).success,
      ).toBe(true);
    },
  );

  it("accepts a finished session without it, as written before", () => {
    expect(accepts(finished())).toBe(true);
    expect(finishedSessionSchema.safeParse(finished()).success).toBe(true);
  });

  it("refuses any other value", () => {
    expect(accepts({ ...finished(), finishedBy: "timer" })).toBe(false);
  });

  it.each(["finish", "expiry"])(
    "refuses an in-progress session with finishedBy %s",
    (finishedBy) => {
      expect(accepts({ ...started(), finishedBy })).toBe(false);
      expect(
        inProgressSessionSchema.safeParse({ ...started(), finishedBy }).success,
      ).toBe(false);
    },
  );

  it("refuses an in-progress record through the finished-only schema", () => {
    expect(finishedSessionSchema.safeParse(started()).success).toBe(false);
  });

  // Rollback safety (workout-history scope item 1): a schema that does not
  // list a field drops it on parse rather than refusing the record. That is
  // how a build from before finishedBy reads a record that has it.
  it("drops a field it does not list instead of refusing the record", () => {
    const parsed = workoutSessionSchema.safeParse({
      ...finished(),
      fieldFromALaterBuild: "x",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data && "fieldFromALaterBuild" in parsed.data).toBe(false);
  });
});
