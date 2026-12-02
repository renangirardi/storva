import type { SessionEdit } from "./applySessionEdit";
import {
  parseDuration,
  parseLoad,
  parseReps,
  parseRest,
  type ExerciseFieldError,
} from "./validateExerciseForm";
import type { InProgressSession } from "./workoutSession";

/** What one session-screen field holds: the raw text typed into it. */
export type SessionFieldInput =
  | { kind: "rest"; exerciseId: string; text: string }
  | { kind: "load"; exerciseId: string; setId: string; text: string }
  | { kind: "reps"; exerciseId: string; setId: string; text: string }
  | {
      kind: "duration";
      exerciseId: string;
      setId: string;
      minutes: string;
      seconds: string;
    };

export type SessionFieldKind = SessionFieldInput["kind"];

export type SessionFieldResult =
  { ok: true; edit: SessionEdit } | { ok: false; error: ExerciseFieldError };

/** A stable key per field: the rest of an exercise, or one value of a set. */
export function sessionFieldKey(field: {
  kind: SessionFieldKind;
  exerciseId: string;
  setId?: string;
}): string {
  return field.kind === "rest"
    ? `rest-${field.exerciseId}`
    : `${field.kind}-${field.setId}`;
}

/**
 * Turns a field's text into the edit to store, or the exercise form's message
 * for it (Feature Brief scope item 7). The exercise parsers are reused, so the
 * session accepts exactly what the exercise form accepts.
 */
export function parseSessionField(
  input: SessionFieldInput,
): SessionFieldResult {
  const { exerciseId } = input;
  switch (input.kind) {
    case "rest": {
      const parsed = parseRest(input.text);
      return parsed.ok
        ? {
            ok: true,
            edit: { type: "rest", exerciseId, restSec: parsed.value },
          }
        : parsed;
    }
    case "load": {
      const parsed = parseLoad(input.text);
      return parsed.ok
        ? {
            ok: true,
            edit: {
              type: "load",
              exerciseId,
              setId: input.setId,
              loadKg: parsed.value,
            },
          }
        : parsed;
    }
    case "reps": {
      const parsed = parseReps(input.text);
      return parsed.ok
        ? {
            ok: true,
            edit: {
              type: "reps",
              exerciseId,
              setId: input.setId,
              reps: parsed.value,
            },
          }
        : parsed;
    }
    case "duration": {
      const parsed = parseDuration(input.minutes, input.seconds);
      return parsed.ok
        ? {
            ok: true,
            edit: {
              type: "duration",
              exerciseId,
              setId: input.setId,
              durationSec: parsed.value,
            },
          }
        : parsed;
    }
  }
}

/**
 * Every field key in on-screen order, top to bottom: each exercise's rest,
 * then its sets' values. Focus goes to the first invalid one on `Finish`.
 */
export function sessionFieldOrder(
  session: Pick<InProgressSession, "exercises">,
): string[] {
  return session.exercises.flatMap((entry) => [
    sessionFieldKey({ kind: "rest", exerciseId: entry.exerciseId }),
    ...entry.sets.flatMap((set) =>
      set.kind === "load"
        ? [
            sessionFieldKey({
              kind: "load",
              exerciseId: entry.exerciseId,
              setId: set.id,
            }),
            sessionFieldKey({
              kind: "reps",
              exerciseId: entry.exerciseId,
              setId: set.id,
            }),
          ]
        : [
            sessionFieldKey({
              kind: "duration",
              exerciseId: entry.exerciseId,
              setId: set.id,
            }),
          ],
    ),
  ]);
}

/** A stored duration as the two texts its fields show. */
export function durationFieldTexts(durationSec: number): {
  minutes: string;
  seconds: string;
} {
  return {
    minutes: String(Math.floor(durationSec / 60)),
    seconds: String(durationSec % 60),
  };
}

/** The text a field shows while it differs from, or is newer than, the record. */
export type SessionFieldDraft =
  { text: string } | { minutes: string; seconds: string };

export function sessionFieldDraft(input: SessionFieldInput): SessionFieldDraft {
  return input.kind === "duration"
    ? { minutes: input.minutes, seconds: input.seconds }
    : { text: input.text };
}
