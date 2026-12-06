import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import SessionRestValue from "@/components/SessionRestValue";
import type { SessionFieldDraft } from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";

// One SessionRestValue with the editor's drafts and errors given as props,
// for session-edit-rest-on-demand's component tests.

export const REST = "Rest (seconds) for Bench press";
export const REST_KEY = "rest-ex-1";

export interface RestState {
  restSec?: number;
  drafts?: Record<string, SessionFieldDraft>;
  errors?: Record<string, ExerciseFieldError>;
}

export function renderRest(state: RestState = {}) {
  const onFieldBlur = vi.fn();
  const onFieldInput = vi.fn();
  const rest = ({ restSec = 90, drafts = {}, errors = {} }: RestState) => (
    <SessionRestValue
      exerciseId="ex-1"
      exerciseName="Bench press"
      restSec={restSec}
      fieldId={(key) => `f-${key}`}
      drafts={drafts}
      errors={errors}
      onFieldInput={onFieldInput}
      onFieldBlur={onFieldBlur}
    />
  );
  const view = render(rest(state));
  return {
    ...view,
    user: userEvent.setup(),
    onFieldBlur,
    onFieldInput,
    pencil: screen.getByRole("button", { name: "Edit rest for Bench press" }),
    update: (next: RestState) => view.rerender(rest(next)),
  };
}
