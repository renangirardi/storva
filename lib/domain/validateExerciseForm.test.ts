import { describe, expect, it } from "vitest";
import {
  durationExercise,
  FIXTURE_MUSCLE_GROUP_ID,
  loadExercise,
  validDurationFormValues,
  validLoadFormValues,
} from "@/testing/exerciseFixtures";
import { EXERCISE_MESSAGES } from "./exercise";
import {
  createExerciseFormValues,
  exerciseToFormValues,
  firstInvalidField,
  validateExerciseForm,
  type ExerciseFormContext,
  type ExerciseFormResult,
  type ExerciseFormValues,
} from "./validateExerciseForm";

const NO_EXERCISES: ExerciseFormContext = { existing: [] };

function validate(
  values: ExerciseFormValues,
  context: ExerciseFormContext = NO_EXERCISES,
): ExerciseFormResult {
  return validateExerciseForm(values, context);
}

/** The saved input, or a failure that names the errors it got instead. */
function savedInput(values: ExerciseFormValues, context = NO_EXERCISES) {
  const result = validate(values, context);
  if (!result.ok) {
    throw new Error(`Expected a valid form, got ${JSON.stringify(result)}`);
  }
  return result.input;
}

function errorsOf(values: ExerciseFormValues, context = NO_EXERCISES) {
  const result = validate(values, context);
  if (result.ok) {
    throw new Error(`Expected errors, got ${JSON.stringify(result.input)}`);
  }
  return result.errors;
}

function savedLoadKg(load: string): number {
  const { measurement } = savedInput(validLoadFormValues({ load }));
  if (measurement.kind !== "load") {
    throw new Error("Expected a load measurement");
  }
  return measurement.defaultLoadKg;
}

describe("createExerciseFormValues (criterion 7)", () => {
  it("pre-selects load, pre-fills rest 90 and reps 10, and leaves the rest empty", () => {
    expect(createExerciseFormValues()).toEqual({
      name: "",
      kind: "load",
      load: "",
      reps: "10",
      durationMinutes: "",
      durationSeconds: "",
      rest: "90",
      muscleGroupIds: [],
    });
  });

  it("is invalid as is, because name, load and a muscle group must be chosen on purpose", () => {
    expect(Object.keys(errorsOf(createExerciseFormValues())).sort()).toEqual([
      "load",
      "muscleGroups",
      "name",
    ]);
  });
});

describe("validateExerciseForm", () => {
  describe("valid submissions", () => {
    it("builds a load-based input (criterion 5)", () => {
      expect(savedInput(validLoadFormValues())).toEqual({
        name: "Bench press",
        measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
        defaultRestSec: 90,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      });
    });

    it("builds a duration-based input in whole seconds with no load or reps (criterion 6)", () => {
      expect(savedInput(validDurationFormValues())).toEqual({
        name: "Running",
        measurement: { kind: "duration", defaultDurationSec: 1800 },
        defaultRestSec: 60,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      });
    });

    it("accepts a decimal comma as the separator (criterion 8)", () => {
      expect(savedLoadKg("12,5")).toBe(12.5);
    });

    it("normalises the name's whitespace (criterion 10)", () => {
      expect(
        savedInput(validLoadFormValues({ name: "  Bench   press  " })).name,
      ).toBe("Bench press");
    });

    it.each([
      ["12.25", 12.25],
      ["0.75", 0.75],
      [".5", 0.5],
      ["5.", 5],
      [" 10 ", 10],
    ])("accepts load %j as %d", (load, kg) => {
      expect(savedLoadKg(load)).toBe(kg);
    });

    it("parses +5 as a load of 5", () => {
      expect(savedLoadKg("+5")).toBe(5);
    });

    it("stores a load of -0 as 0, not negative zero", () => {
      expect(Object.is(savedLoadKg("-0"), 0)).toBe(true);
    });

    it("reads reps 010 as 10", () => {
      const { measurement } = savedInput(validLoadFormValues({ reps: "010" }));

      expect(measurement).toMatchObject({ defaultReps: 10 });
    });

    it("reads rest 090 as 90", () => {
      expect(
        savedInput(validLoadFormValues({ rest: "090" })).defaultRestSec,
      ).toBe(90);
    });

    it("stores a rest of -0 as 0, not negative zero", () => {
      const rest = savedInput(
        validLoadFormValues({ rest: "-0" }),
      ).defaultRestSec;

      expect(Object.is(rest, 0)).toBe(true);
    });

    it("counts an empty Seconds field next to filled Minutes as 0", () => {
      const input = savedInput(
        validDurationFormValues({ durationMinutes: "2", durationSeconds: "" }),
      );

      expect(input.measurement).toEqual({
        kind: "duration",
        defaultDurationSec: 120,
      });
    });

    it("counts an empty Minutes field next to filled Seconds as 0", () => {
      const input = savedInput(
        validDurationFormValues({ durationMinutes: "", durationSeconds: "45" }),
      );

      expect(input.measurement).toEqual({
        kind: "duration",
        defaultDurationSec: 45,
      });
    });

    it.each([
      ["load 0", validLoadFormValues({ load: "0" })],
      ["load 500", validLoadFormValues({ load: "500" })],
      ["reps 1", validLoadFormValues({ reps: "1" })],
      ["reps 100", validLoadFormValues({ reps: "100" })],
      [
        "duration 0:01",
        validDurationFormValues({ durationMinutes: "0", durationSeconds: "1" }),
      ],
      [
        "duration 4:00:00",
        validDurationFormValues({
          durationMinutes: "240",
          durationSeconds: "0",
        }),
      ],
      ["rest 0", validLoadFormValues({ rest: "0" })],
      ["rest 1800", validLoadFormValues({ rest: "1800" })],
    ])("accepts the boundary value %s (criterion 12)", (_label, values) => {
      expect(validate(values).ok).toBe(true);
    });

    it("validates only the selected kind, ignoring text left in the other kind's fields", () => {
      const input = savedInput(
        validDurationFormValues({ load: "abc", reps: "0" }),
      );

      expect(input.measurement).toEqual({
        kind: "duration",
        defaultDurationSec: 1800,
      });
    });

    it("ignores invalid duration text while load is selected", () => {
      expect(
        validate(
          validLoadFormValues({
            durationMinutes: "1.5",
            durationSeconds: "99",
          }),
        ).ok,
      ).toBe(true);
    });
  });

  describe("name rules", () => {
    const bench = loadExercise("Bench press");

    it.each(["", "   "])("asks for a name when it is %j", (name) => {
      expect(errorsOf(validLoadFormValues({ name })).name?.message).toBe(
        EXERCISE_MESSAGES.nameRequired,
      );
    });

    it("rejects a 61-character name", () => {
      expect(
        errorsOf(validLoadFormValues({ name: "a".repeat(61) })).name?.message,
      ).toBe(EXERCISE_MESSAGES.nameTooLong);
    });

    it("accepts a 60-character name", () => {
      expect(validate(validLoadFormValues({ name: "a".repeat(60) })).ok).toBe(
        true,
      );
    });

    it("measures the length after collapsing whitespace", () => {
      const sixtyAfterNormalising = `  ${"a".repeat(30)}    ${"b".repeat(29)}  `;

      expect(
        validate(validLoadFormValues({ name: sixtyAfterNormalising })).ok,
      ).toBe(true);
    });

    it("rejects a pasted 10,000-character name with the length message", () => {
      expect(
        errorsOf(validLoadFormValues({ name: "x".repeat(10_000) })).name
          ?.message,
      ).toBe(EXERCISE_MESSAGES.nameTooLong);
    });

    it("rejects a name that matches an existing one ignoring case", () => {
      expect(
        errorsOf(validLoadFormValues({ name: "BENCH PRESS" }), {
          existing: [bench],
        }).name?.message,
      ).toBe(EXERCISE_MESSAGES.nameTaken);
    });

    it("rejects a name that matches an existing one ignoring extra whitespace", () => {
      expect(
        errorsOf(validLoadFormValues({ name: " bench    press " }), {
          existing: [bench],
        }).name?.message,
      ).toBe(EXERCISE_MESSAGES.nameTaken);
    });

    it("accepts the exercise's own name with different casing when editing (criterion 13)", () => {
      expect(
        validate(validLoadFormValues({ name: "Bench Press" }), {
          existing: [bench],
          currentId: bench.id,
        }).ok,
      ).toBe(true);
    });

    it("treats names that differ only by accents as distinct", () => {
      expect(
        validate(validLoadFormValues({ name: "Café walk" }), {
          existing: [loadExercise("Cafe walk")],
        }).ok,
      ).toBe(true);
    });

    it("keeps markup in a name as typed", () => {
      expect(
        savedInput(validLoadFormValues({ name: "<b>Squat</b>" })).name,
      ).toBe("<b>Squat</b>");
    });
  });

  describe("load rules (criterion 11)", () => {
    it.each([
      ["", EXERCISE_MESSAGES.loadRequired],
      ["   ", EXERCISE_MESSAGES.loadRequired],
      ["abc", EXERCISE_MESSAGES.loadNotANumber],
      ["1,2.5", EXERCISE_MESSAGES.loadNotANumber],
      ["1.2.5", EXERCISE_MESSAGES.loadNotANumber],
      ["1e2", EXERCISE_MESSAGES.loadNotANumber],
      ["Infinity", EXERCISE_MESSAGES.loadNotANumber],
      [".", EXERCISE_MESSAGES.loadNotANumber],
      ["-1", EXERCISE_MESSAGES.loadRange],
      ["500.25", EXERCISE_MESSAGES.loadRange],
      ["10.1", EXERCISE_MESSAGES.loadStep],
      ["12,3", EXERCISE_MESSAGES.loadStep],
    ])("rejects load %j with %j", (load, message) => {
      expect(errorsOf(validLoadFormValues({ load })).load?.message).toBe(
        message,
      );
    });
  });

  describe("reps rules (criterion 11)", () => {
    it.each([
      ["", EXERCISE_MESSAGES.repsRequired],
      ["0", EXERCISE_MESSAGES.repsRange],
      ["101", EXERCISE_MESSAGES.repsRange],
      ["8.5", EXERCISE_MESSAGES.repsRange],
      ["ten", EXERCISE_MESSAGES.repsRange],
      ["-0", EXERCISE_MESSAGES.repsRange],
    ])("rejects reps %j with %j", (reps, message) => {
      expect(errorsOf(validLoadFormValues({ reps })).reps?.message).toBe(
        message,
      );
    });
  });

  describe("duration rules (criterion 11)", () => {
    it.each([
      ["", "", EXERCISE_MESSAGES.durationRequired, ["minutes", "seconds"]],
      ["0", "0", EXERCISE_MESSAGES.durationRange, ["minutes", "seconds"]],
      ["240", "1", EXERCISE_MESSAGES.durationRange, ["minutes", "seconds"]],
      ["241", "", EXERCISE_MESSAGES.durationRange, ["minutes", "seconds"]],
      ["-1", "0", EXERCISE_MESSAGES.durationRange, ["minutes", "seconds"]],
      ["1", "60", EXERCISE_MESSAGES.secondsRange, ["seconds"]],
      ["1", "-1", EXERCISE_MESSAGES.secondsRange, ["seconds"]],
      ["1.5", "0", EXERCISE_MESSAGES.wholeMinutesSeconds, ["minutes"]],
      ["1", "1.5", EXERCISE_MESSAGES.wholeMinutesSeconds, ["seconds"]],
      ["a", "b", EXERCISE_MESSAGES.wholeMinutesSeconds, ["minutes", "seconds"]],
    ])(
      "rejects %j min %j s with %j on %j",
      (durationMinutes, durationSeconds, message, parts) => {
        expect(
          errorsOf(
            validDurationFormValues({ durationMinutes, durationSeconds }),
          ).duration,
        ).toEqual({ message, parts });
      },
    );
  });

  describe("rest rules (criterion 11)", () => {
    it.each([
      ["", EXERCISE_MESSAGES.restRequired],
      ["abc", EXERCISE_MESSAGES.restNotWhole],
      ["90.5", EXERCISE_MESSAGES.restNotWhole],
      ["1:30", EXERCISE_MESSAGES.restNotWhole],
      ["1.5", EXERCISE_MESSAGES.restNotWhole],
      ["90s", EXERCISE_MESSAGES.restNotWhole],
      ["-1", EXERCISE_MESSAGES.restRange],
      ["1801", EXERCISE_MESSAGES.restRange],
    ])("rejects rest %j with %j", (rest, message) => {
      expect(errorsOf(validLoadFormValues({ rest })).rest?.message).toBe(
        message,
      );
    });

    it("checks rest on a duration-based exercise too", () => {
      expect(
        errorsOf(validDurationFormValues({ rest: "" })).rest?.message,
      ).toBe(EXERCISE_MESSAGES.restRequired);
    });
  });

  it("reports every invalid field at once", () => {
    const errors = errorsOf(
      validLoadFormValues({ name: "", load: "abc", reps: "0", rest: "-1" }),
    );

    expect(Object.keys(errors).sort()).toEqual([
      "load",
      "name",
      "reps",
      "rest",
    ]);
  });
});

describe("firstInvalidField", () => {
  it("picks the topmost invalid field in on-screen order", () => {
    expect(
      firstInvalidField({
        rest: { message: "x" },
        reps: { message: "x" },
        load: { message: "x" },
      }),
    ).toBe("load");
  });

  it("puts duration before rest", () => {
    expect(
      firstInvalidField({ rest: { message: "x" }, duration: { message: "x" } }),
    ).toBe("duration");
  });

  it("is undefined when there are no errors", () => {
    expect(firstInvalidField({})).toBeUndefined();
  });
});

describe("exerciseToFormValues", () => {
  it("fills the form with a load-based exercise's stored values", () => {
    expect(
      exerciseToFormValues(
        loadExercise("Bench press", { loadKg: 12.5, reps: 8, restSec: 120 }),
      ),
    ).toEqual({
      name: "Bench press",
      kind: "load",
      load: "12.5",
      reps: "8",
      durationMinutes: "",
      durationSeconds: "",
      rest: "120",
      muscleGroupIds: [],
    });
  });

  it("splits a duration into minutes and seconds and leaves reps empty", () => {
    expect(
      exerciseToFormValues(
        durationExercise("Plank", { durationSec: 95, restSec: 30 }),
      ),
    ).toEqual({
      name: "Plank",
      kind: "duration",
      load: "",
      reps: "",
      durationMinutes: "1",
      durationSeconds: "35",
      rest: "30",
      muscleGroupIds: [],
    });
  });

  it("shows a 4-hour duration as 240 minutes and 0 seconds", () => {
    const values = exerciseToFormValues(
      durationExercise("Hike", { durationSec: 14400 }),
    );

    expect([values.durationMinutes, values.durationSeconds]).toEqual([
      "240",
      "0",
    ]);
  });

  it.each([
    [
      "load-based",
      loadExercise("Bench press", {
        loadKg: 0.25,
        reps: 1,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      }),
    ],
    [
      "duration-based",
      durationExercise("Running", {
        durationSec: 3725,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      }),
    ],
  ])(
    "round-trips a %s exercise back to the same input when saved unchanged",
    (_label, exercise) => {
      const input = savedInput(exerciseToFormValues(exercise), {
        existing: [exercise],
        currentId: exercise.id,
      });

      expect(input).toEqual({
        name: exercise.name,
        measurement: exercise.measurement,
        defaultRestSec: exercise.defaultRestSec,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      });
    },
  );
});
