import { describe, expect, it } from "vitest";
import { durationExercise, loadExercise } from "@/testing/exerciseFixtures";
import { durationSet, loadSet } from "@/testing/sessionFixtures";
import { planEntryFinish } from "./planEntryFinish";

// unreadable-exercise-at-finish scope item 1 and its Edge cases.

const bench = loadExercise("Bench press", {
  loadKg: 10,
  reps: 10,
  restSec: 90,
});
const running = durationExercise("Running", { durationSec: 1800 });

function loadEntry(done = true, restSec = 90) {
  return {
    measurementKind: "load" as const,
    sets: [loadSet(12, 8, done)],
    restSec,
  };
}

const durationEntry = {
  measurementKind: "duration" as const,
  sets: [durationSet(2400)],
  restSec: 60,
};

function unreadable(...issuePaths: string[]) {
  return { status: "unreadable-exercise", issuePaths };
}

const updatedBench = {
  measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
  defaultRestSec: 90,
};

describe("planEntryFinish order of outcomes (criterion 2)", () => {
  it.each([
    ["row 1: missing", true, undefined, { status: "missing-exercise" }],
    [
      "row 2: no measurement and no done set",
      false,
      { ...bench, measurement: undefined },
      unreadable("measurement"),
    ],
    [
      "row 3: a kind of 7",
      true,
      { ...bench, measurement: { kind: 7 } },
      unreadable("measurement.kind"),
    ],
    [
      "row 4: a kind of cardio",
      true,
      { ...bench, measurement: { kind: "cardio" } },
      { status: "kind-changed" },
    ],
    [
      "row 5: only an empty name and no done set",
      false,
      { ...bench, name: "" },
      { status: "no-done-sets" },
    ],
  ])("%s", (_row, done, record, plan) => {
    expect(planEntryFinish(record, loadEntry(done))).toEqual(plan);
  });
});

describe("planEntryFinish measurement that has no readable type", () => {
  it.each([
    ["null", null, "measurement"],
    ["text", "load", "measurement"],
    ["a number", 7, "measurement"],
    ["a list", [], "measurement"],
    ["an object with no kind", {}, "measurement.kind"],
    ["a null kind", { kind: null }, "measurement.kind"],
  ])("is unreadable when it is %s", (_name, measurement, path) => {
    for (const done of [true, false]) {
      expect(
        planEntryFinish({ ...bench, measurement }, loadEntry(done)),
      ).toEqual(unreadable(path));
    }
  });

  it("reads an empty text kind as another type, not as unreadable", () => {
    const record = { ...bench, measurement: { kind: "" } };

    expect(planEntryFinish(record, loadEntry())).toEqual({
      status: "kind-changed",
    });
  });
});

describe("planEntryFinish write-back", () => {
  it("writes the measurement alone when the stored rest is valid", () => {
    expect(planEntryFinish(bench, loadEntry(true, 120))).toEqual({
      status: "updated",
      changes: { measurement: updatedBench.measurement },
      defaults: updatedBench,
    });
  });

  it("writes the session's rest with the measurement when the stored rest is bad", () => {
    const record = { ...bench, defaultRestSec: -5 };
    const repaired = {
      measurement: updatedBench.measurement,
      defaultRestSec: 45,
    };

    expect(planEntryFinish(record, loadEntry(true, 45))).toEqual({
      status: "updated",
      changes: repaired,
      defaults: repaired,
    });
  });

  it("repairs reps of 0 from the done set (criterion 3)", () => {
    const record = {
      ...bench,
      measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 0 },
    };

    expect(planEntryFinish(record, loadEntry())).toMatchObject({
      status: "updated",
      changes: { measurement: updatedBench.measurement },
    });
  });

  it("replaces a stored load of -5 with the done set", () => {
    const record = {
      ...bench,
      measurement: { kind: "load", defaultLoadKg: -5, defaultReps: 10 },
    };

    expect(planEntryFinish(record, loadEntry())).toMatchObject({
      status: "updated",
      changes: { measurement: updatedBench.measurement },
    });
  });

  it.each([600, "abc"])("skips a stored load of %s", (defaultLoadKg) => {
    const record = {
      ...bench,
      measurement: { kind: "load", defaultLoadKg, defaultReps: 10 },
    };

    expect(planEntryFinish(record, loadEntry())).toEqual(
      unreadable("measurement.defaultLoadKg"),
    );
  });

  it.each([99999, "abc"])(
    "skips a stored duration of %s",
    (defaultDurationSec) => {
      const record = {
        ...running,
        measurement: { kind: "duration", defaultDurationSec },
      };

      expect(planEntryFinish(record, durationEntry)).toEqual(
        unreadable("measurement.defaultDurationSec"),
      );
    },
  );

  it("replaces a stored duration of -5 with the done set", () => {
    const record = {
      ...running,
      measurement: { kind: "duration", defaultDurationSec: -5 },
    };

    expect(planEntryFinish(record, durationEntry)).toMatchObject({
      status: "updated",
      changes: {
        measurement: { kind: "duration", defaultDurationSec: 2400 },
      },
    });
  });

  it.each([
    ["no muscle groups field", undefined],
    ["an empty muscle group list", []],
    ["an id with no group", ["00000000-0000-4000-8000-00000000dead"]],
  ])("updates an exercise with %s", (_name, muscleGroupIds) => {
    const record = { ...bench, muscleGroupIds };

    expect(planEntryFinish(record, loadEntry()).status).toBe("updated");
  });

  it.each([
    ["muscleGroupIds", "Peito"],
    ["createdAt", "yesterday"],
    ["updatedAt", null],
    ["name", ""],
  ])("skips a record whose %s is damaged", (field, value) => {
    const record = { ...bench, [field]: value };

    expect(planEntryFinish(record, loadEntry())).toEqual(unreadable(field));
  });

  it("skips the whole record for a bad rest and an empty name, without repairing the rest", () => {
    const record = { ...bench, name: "", defaultRestSec: -5 };

    expect(planEntryFinish(record, loadEntry())).toEqual(unreadable("name"));
  });

  it("reports each failing path once and never a stored value", () => {
    const record = {
      ...bench,
      name: "",
      muscleGroupIds: ["SECRET-1", "SECRET-2"],
    };

    const plan = planEntryFinish(record, loadEntry());

    expect(plan).toEqual(
      unreadable("name", "muscleGroupIds.0", "muscleGroupIds.1"),
    );
    expect(JSON.stringify(plan)).not.toContain("SECRET");
  });

  it("reports a path that fails two checks once", () => {
    // 600.1 kg is both over the range and off the 0.25 step.
    const record = {
      ...bench,
      measurement: { kind: "load", defaultLoadKg: 600.1, defaultReps: 10 },
    };

    expect(planEntryFinish(record, loadEntry())).toEqual(
      unreadable("measurement.defaultLoadKg"),
    );
  });

  it("does not change the record it is given", () => {
    const record = structuredClone({ ...bench, defaultRestSec: -5 });
    const before = structuredClone(record);

    planEntryFinish(record, loadEntry());

    expect(record).toEqual(before);
  });
});
