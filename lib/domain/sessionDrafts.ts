import { applySessionEdit, type SessionEdit } from "./applySessionEdit";
import {
  parseSessionField,
  sessionFieldDraft,
  sessionFieldKey,
  sessionFieldOrder,
  type SessionFieldDraft,
  type SessionFieldInput,
} from "./parseSessionField";
import type { ExerciseFieldError } from "./validateExerciseForm";
import type { InProgressSession } from "./workoutSession";

/**
 * What was typed into one field (Feature Brief scope item 7).
 * - `pending`: not stored yet, valid or not.
 * - `failed`: valid, and its last save failed.
 * - `saved`: stored; only the text is still shown, until the field is left
 *   and the record has caught up.
 */
export interface SessionDraftEntry {
  readonly input: SessionFieldInput;
  readonly status: "pending" | "failed" | "saved";
  /** The field has not been left since this was typed. */
  readonly editing: boolean;
}

export type SessionDrafts = Readonly<Record<string, SessionDraftEntry>>;

export interface DraftToSave {
  key: string;
  input: SessionFieldInput;
  edit: SessionEdit;
}

type SessionExercises = Pick<InProgressSession, "exercises">;

function filterDrafts(
  drafts: SessionDrafts,
  keep: (entry: SessionDraftEntry, key: string) => boolean,
): SessionDrafts {
  return Object.fromEntries(
    Object.entries(drafts).filter(([key, entry]) => keep(entry, key)),
  );
}

/**
 * Typing. A failed draft stays failed while the new text is valid, because
 * the field is still unsaved; an invalid text replaces it.
 */
export function withTypedDraft(
  drafts: SessionDrafts,
  input: SessionFieldInput,
): SessionDrafts {
  const key = sessionFieldKey(input);
  const stillFailed =
    drafts[key]?.status === "failed" && parseSessionField(input).ok;
  return {
    ...drafts,
    [key]: { input, status: stillFailed ? "failed" : "pending", editing: true },
  };
}

/** The outcome of saving `input`, which may have been retyped meanwhile. */
export function withSaveOutcome(
  drafts: SessionDrafts,
  { key, input }: Pick<DraftToSave, "key" | "input">,
  outcome: "saved" | "failed" | "gone",
): SessionDrafts {
  const entry = drafts[key];
  if (!entry) {
    return drafts;
  }
  if (outcome === "gone") {
    return filterDrafts(drafts, (_entry, other) => other !== key);
  }
  if (entry.input === input) {
    return { ...drafts, [key]: { ...entry, status: outcome } };
  }
  const status =
    outcome === "failed" && parseSessionField(entry.input).ok
      ? "failed"
      : "pending";
  return { ...drafts, [key]: { ...entry, status } };
}

/** Leaving a field: a draft stays, a text already stored has done its job. */
export function withFieldLeft(
  drafts: SessionDrafts,
  key: string,
): SessionDrafts {
  const entry = drafts[key];
  if (!entry) {
    return drafts;
  }
  if (entry.status === "saved") {
    return filterDrafts(drafts, (_entry, other) => other !== key);
  }
  return { ...drafts, [key]: { ...entry, editing: false } };
}

/**
 * A newer version of the session: drops the drafts of sets and entries it no
 * longer has, and the saved texts of fields that were left.
 */
export function withNewSession(
  drafts: SessionDrafts,
  session: SessionExercises,
): SessionDrafts {
  const order = new Set(sessionFieldOrder(session));
  return filterDrafts(
    drafts,
    (entry, key) =>
      order.has(key) && (entry.status !== "saved" || entry.editing),
  );
}

/**
 * After a save: drops the saved texts of fields that were left once the
 * session shown holds their value, so a field never flashes the old value
 * while the live update is on its way.
 */
export function withoutShownSaves(
  drafts: SessionDrafts,
  session: InProgressSession,
): SessionDrafts {
  return filterDrafts(drafts, (entry) => {
    if (entry.status !== "saved" || entry.editing) {
      return true;
    }
    const parsed = parseSessionField(entry.input);
    const next = parsed.ok ? applySessionEdit(session, parsed.edit) : null;
    return JSON.stringify(next) !== JSON.stringify(session);
  });
}

/** Every valid draft not stored yet, in on-screen order. */
export function draftsToSave(
  drafts: SessionDrafts,
  session: SessionExercises,
): DraftToSave[] {
  return sessionFieldOrder(session).flatMap((key) => {
    const entry = drafts[key];
    if (!entry || entry.status === "saved") {
      return [];
    }
    const parsed = parseSessionField(entry.input);
    return parsed.ok ? [{ key, input: entry.input, edit: parsed.edit }] : [];
  });
}

export function draftTexts(
  drafts: SessionDrafts,
): Record<string, SessionFieldDraft> {
  return Object.fromEntries(
    Object.entries(drafts).map(([key, { input }]) => [
      key,
      sessionFieldDraft(input),
    ]),
  );
}

export function draftErrors(
  drafts: SessionDrafts,
): Record<string, ExerciseFieldError> {
  return Object.fromEntries(
    Object.entries(drafts).flatMap(([key, { input }]) => {
      const parsed = parseSessionField(input);
      return parsed.ok ? [] : [[key, parsed.error] as const];
    }),
  );
}

export function hasFailedDraft(drafts: SessionDrafts): boolean {
  return Object.values(drafts).some((entry) => entry.status === "failed");
}
