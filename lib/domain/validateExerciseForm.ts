import type { z } from "zod";
import {
  defaultRestSecSchema,
  durationMeasurementSchema,
  EXERCISE_MESSAGES,
  exerciseNameSchema,
  exerciseSaveInputSchema,
  loadMeasurementSchema,
  type Exercise,
  type ExerciseSaveInput,
  type MeasurementKind,
} from "./exercise";
import { isExerciseNameTaken } from "./isExerciseNameTaken";

/** What the form holds: every field is the raw text the user typed. */
export interface ExerciseFormValues {
  name: string;
  kind: MeasurementKind;
  load: string;
  reps: string;
  durationMinutes: string;
  durationSeconds: string;
  rest: string;
  /** The ids of the checked muscle groups. */
  muscleGroupIds: string[];
}

export type ExerciseFormField =
  "name" | "load" | "reps" | "duration" | "rest" | "muscleGroups";

export type TimePart = "minutes" | "seconds";

export interface ExerciseFieldError {
  message: string;
  /** For `duration`: which of its two inputs is at fault. */
  parts?: readonly TimePart[];
}

export type ExerciseFormErrors = Partial<
  Record<ExerciseFormField, ExerciseFieldError>
>;

export type ExerciseFormResult =
  | { ok: true; input: ExerciseSaveInput }
  | { ok: false; errors: ExerciseFormErrors };

export interface ExerciseFormContext {
  /** Every stored exercise, for the uniqueness check. */
  existing: readonly Pick<Exercise, "id" | "name">[];
  /** The exercise being edited; absent on create. */
  currentId?: string;
}

/** Top-to-bottom order of the fields on screen. */
export const EXERCISE_FORM_FIELDS: readonly ExerciseFormField[] = [
  "name",
  "load",
  "reps",
  "duration",
  "rest",
  "muscleGroups",
];

const BOTH_PARTS: readonly TimePart[] = ["minutes", "seconds"];

/**
 * Name, load and duration start empty so they are always entered on purpose.
 * Reps and rest start at common values to save typing (Feature Brief, Open
 * question 8).
 */
export function createExerciseFormValues(): ExerciseFormValues {
  return {
    name: "",
    kind: "load",
    load: "",
    reps: "10",
    durationMinutes: "",
    durationSeconds: "",
    rest: "90",
    muscleGroupIds: [],
  };
}

function splitSeconds(
  totalSeconds: number,
): [minutes: string, seconds: string] {
  return [String(Math.floor(totalSeconds / 60)), String(totalSeconds % 60)];
}

// A stored value that is not a list, or repeats an id, is repaired on save.
function formGroupIds(stored: unknown): string[] {
  return Array.isArray(stored) ? [...new Set<string>(stored)] : [];
}

export function exerciseToFormValues(exercise: Exercise): ExerciseFormValues {
  const values = createExerciseFormValues();
  const { measurement } = exercise;
  if (measurement.kind === "load") {
    return {
      ...values,
      name: exercise.name,
      kind: "load",
      load: String(measurement.defaultLoadKg),
      reps: String(measurement.defaultReps),
      rest: String(exercise.defaultRestSec),
      muscleGroupIds: formGroupIds(exercise.muscleGroupIds),
    };
  }
  const [durationMinutes, durationSeconds] = splitSeconds(
    measurement.defaultDurationSec,
  );
  return {
    ...values,
    name: exercise.name,
    kind: "duration",
    reps: "",
    durationMinutes,
    durationSeconds,
    rest: String(exercise.defaultRestSec),
    muscleGroupIds: formGroupIds(exercise.muscleGroupIds),
  };
}

export type Parsed<T> =
  { ok: true; value: T } | { ok: false; error: ExerciseFieldError };

// `.` or `,` as the decimal separator, at most one of them, optional sign.
const DECIMAL_PATTERN = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;
const WHOLE_NUMBER_PATTERN = /^[+-]?\d+$/;

function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid value.";
}

function checkWith<T>(
  schema: z.ZodType<T>,
  value: unknown,
  parts?: readonly TimePart[],
): Parsed<T> {
  const result = schema.safeParse(value);
  if (result.success) {
    return { ok: true, value: result.data };
  }
  return {
    ok: false,
    error: { message: firstIssueMessage(result.error), parts },
  };
}

export function parseLoad(text: string): Parsed<number> {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { ok: false, error: { message: EXERCISE_MESSAGES.loadRequired } };
  }
  if (!DECIMAL_PATTERN.test(trimmed)) {
    return { ok: false, error: { message: EXERCISE_MESSAGES.loadNotANumber } };
  }
  // `+ 0` stores -0 as 0.
  const kg = Number(trimmed.replace(",", ".")) + 0;
  return checkWith(loadMeasurementSchema.shape.defaultLoadKg, kg);
}

export function parseReps(text: string): Parsed<number> {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { ok: false, error: { message: EXERCISE_MESSAGES.repsRequired } };
  }
  if (!WHOLE_NUMBER_PATTERN.test(trimmed)) {
    return { ok: false, error: { message: EXERCISE_MESSAGES.repsRange } };
  }
  return checkWith(loadMeasurementSchema.shape.defaultReps, Number(trimmed));
}

/**
 * Whole seconds only. `1:30`, `1.5` or `90s` are refused rather than
 * converted, so the stored value is always exactly what was typed.
 */
export function parseRest(text: string): Parsed<number> {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { ok: false, error: { message: EXERCISE_MESSAGES.restRequired } };
  }
  if (!WHOLE_NUMBER_PATTERN.test(trimmed)) {
    return { ok: false, error: { message: EXERCISE_MESSAGES.restNotWhole } };
  }
  // `+ 0` stores -0 as 0.
  return checkWith(defaultRestSecSchema, Number(trimmed) + 0);
}

/**
 * Duration minutes and seconds to whole seconds. One empty field next to a
 * filled one counts as 0; both empty is `requiredMessage`. The total range is
 * left to the schema.
 */
function parseMinutesSeconds(
  minutesText: string,
  secondsText: string,
  requiredMessage: string,
): Parsed<number> {
  const minutes = minutesText.trim();
  const seconds = secondsText.trim();
  if (minutes === "" && seconds === "") {
    return {
      ok: false,
      error: { message: requiredMessage, parts: BOTH_PARTS },
    };
  }
  const notWhole = BOTH_PARTS.filter((part) => {
    const text = part === "minutes" ? minutes : seconds;
    return text !== "" && !WHOLE_NUMBER_PATTERN.test(text);
  });
  if (notWhole.length > 0) {
    return {
      ok: false,
      error: {
        message: EXERCISE_MESSAGES.wholeMinutesSeconds,
        parts: notWhole,
      },
    };
  }
  const minuteCount = minutes === "" ? 0 : Number(minutes);
  const secondCount = seconds === "" ? 0 : Number(seconds);
  if (secondCount < 0 || secondCount > 59) {
    return {
      ok: false,
      error: { message: EXERCISE_MESSAGES.secondsRange, parts: ["seconds"] },
    };
  }
  return { ok: true, value: minuteCount * 60 + secondCount + 0 };
}

/** Minutes and seconds text to a valid duration in whole seconds. */
export function parseDuration(
  minutesText: string,
  secondsText: string,
): Parsed<number> {
  const total = parseMinutesSeconds(
    minutesText,
    secondsText,
    EXERCISE_MESSAGES.durationRequired,
  );
  return total.ok
    ? checkWith(
        durationMeasurementSchema.shape.defaultDurationSec,
        total.value,
        BOTH_PARTS,
      )
    : total;
}

function parseName(
  text: string,
  { existing, currentId }: ExerciseFormContext,
): Parsed<string> {
  const parsed = checkWith(exerciseNameSchema, text);
  if (parsed.ok && isExerciseNameTaken(existing, parsed.value, currentId)) {
    return { ok: false, error: { message: EXERCISE_MESSAGES.nameTaken } };
  }
  return parsed;
}

/** The selected kind's measurement; its field errors go into `errors`. */
function parseMeasurement(
  values: ExerciseFormValues,
  errors: ExerciseFormErrors,
): ExerciseSaveInput["measurement"] | undefined {
  if (values.kind === "load") {
    const load = parseLoad(values.load);
    const reps = parseReps(values.reps);
    if (!load.ok) {
      errors.load = load.error;
    }
    if (!reps.ok) {
      errors.reps = reps.error;
    }
    if (!load.ok || !reps.ok) {
      return undefined;
    }
    return {
      kind: "load",
      defaultLoadKg: load.value,
      defaultReps: reps.value,
    };
  }
  const duration = parseDuration(
    values.durationMinutes,
    values.durationSeconds,
  );
  if (!duration.ok) {
    errors.duration = duration.error;
    return undefined;
  }
  return { kind: "duration", defaultDurationSec: duration.value };
}

/**
 * Turns the form's text into a valid `ExerciseSaveInput`, or one error per
 * invalid field. Only the selected kind's fields are checked, so text left
 * in the other kind's fields never blocks a save.
 */
export function validateExerciseForm(
  values: ExerciseFormValues,
  context: ExerciseFormContext,
): ExerciseFormResult {
  const errors: ExerciseFormErrors = {};

  const name = parseName(values.name, context);
  if (!name.ok) {
    errors.name = name.error;
  }

  const measurement = parseMeasurement(values, errors);

  const rest = parseRest(values.rest);
  if (!rest.ok) {
    errors.rest = rest.error;
  }

  if (values.muscleGroupIds.length === 0) {
    errors.muscleGroups = { message: EXERCISE_MESSAGES.muscleGroupsRequired };
  }

  if (Object.keys(errors).length > 0 || !name.ok || !rest.ok || !measurement) {
    return { ok: false, errors };
  }

  // Every part already passed its own schema; this re-check through the
  // whole-record schema keeps that schema the single gate for a save.
  const input = exerciseSaveInputSchema.parse({
    name: name.value,
    measurement,
    defaultRestSec: rest.value,
    muscleGroupIds: values.muscleGroupIds,
  });
  return { ok: true, input };
}

/** The first invalid field in on-screen order, where focus goes on a failed save. */
export function firstInvalidField(
  errors: ExerciseFormErrors,
): ExerciseFormField | undefined {
  return EXERCISE_FORM_FIELDS.find((field) => errors[field] !== undefined);
}
