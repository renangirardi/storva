import { sessionFieldKey } from "./parseSessionField";
import type { ExerciseFieldError, TimePart } from "./validateExerciseForm";
import type { SessionSet } from "./workoutSession";

/**
 * One session field shown only on demand: a single textbox (`text`), or the
 * `Minutes` and `Seconds` pair of a duration (`time`).
 */
export interface OnDemandField {
  key: string;
  kind: "text" | "time";
}

/** Where focus goes: a field, and for a duration, which of its parts. */
export interface FieldFocus {
  key: string;
  part?: TimePart;
}

/** What pressing the pencil of a group of on-demand fields does. */
export type PencilAction =
  | { kind: "open"; focus: FieldFocus }
  | { kind: "focus-error"; focus: FieldFocus }
  | { kind: "close"; save: string[] };

type FieldTexts = Readonly<Record<string, unknown>>;
type FieldErrors = Readonly<Record<string, ExerciseFieldError>>;

/** A set's fields in on-screen order: load then reps, or its duration. */
export function setFields(
  exerciseId: string,
  set: SessionSet,
): OnDemandField[] {
  const setId = set.id;
  return set.kind === "load"
    ? [
        {
          key: sessionFieldKey({ kind: "load", exerciseId, setId }),
          kind: "text",
        },
        {
          key: sessionFieldKey({ kind: "reps", exerciseId, setId }),
          kind: "text",
        },
      ]
    : [
        {
          key: sessionFieldKey({ kind: "duration", exerciseId, setId }),
          kind: "time",
        },
      ];
}

/** An exercise's rest: one textbox (docs/features/session-edit-rest-on-demand.md). */
export function restFields(exerciseId: string): OnDemandField[] {
  return [{ key: sessionFieldKey({ kind: "rest", exerciseId }), kind: "text" }];
}

/**
 * Whether the fields must be shown whatever was chosen: a draft or an error
 * would otherwise be hidden, and could be lost unseen.
 */
export function mustShowFields(
  fields: readonly OnDemandField[],
  drafts: FieldTexts,
  errors: FieldErrors,
): boolean {
  return fields.some(({ key }) => key in drafts || key in errors);
}

function focusOf(field: OnDemandField, error?: ExerciseFieldError): FieldFocus {
  return field.kind === "time"
    ? { key: field.key, part: error?.parts?.[0] ?? "minutes" }
    : { key: field.key };
}

/**
 * Opening focuses the first field. Closing focuses the first field with an
 * error instead, and keeps the fields shown; otherwise it closes and names
 * the fields whose drafts to save, as leaving them would.
 */
export function pencilAction(
  fields: readonly OnDemandField[],
  open: boolean,
  drafts: FieldTexts,
  errors: FieldErrors,
): PencilAction {
  const [first] = fields;
  if (!open && first) {
    return { kind: "open", focus: focusOf(first) };
  }
  const invalid = fields.find(({ key }) => key in errors);
  if (invalid) {
    return {
      kind: "focus-error",
      focus: focusOf(invalid, errors[invalid.key]),
    };
  }
  return {
    kind: "close",
    save: fields.filter(({ key }) => key in drafts).map(({ key }) => key),
  };
}
