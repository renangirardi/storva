import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import SessionSetRow from "@/components/SessionSetRow";
import type { SessionFieldDraft } from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionSet } from "@/lib/domain/workoutSession";

// One SessionSetRow with the editor's drafts and errors given as props, for
// session-edit-sets-on-demand's row tests.

export const LOAD_SET: SessionSet = {
  id: "set-a",
  kind: "load",
  loadKg: 12.5,
  reps: 8,
  done: false,
};
export const DURATION_SET: SessionSet = {
  id: "set-b",
  kind: "duration",
  durationSec: 95,
  done: false,
};
export const LOAD = "Load (kg) for set 2 of Bench press";
export const REPS = "Reps for set 2 of Bench press";
export const MINUTES = "Minutes for set 2 of Running";
export const SECONDS = "Seconds for set 2 of Running";

export interface State {
  drafts?: Record<string, SessionFieldDraft>;
  errors?: Record<string, ExerciseFieldError>;
}

export function renderRow(set: SessionSet, state: State = {}) {
  const exerciseName = set.kind === "load" ? "Bench press" : "Running";
  const onFieldBlur = vi.fn();
  const row = ({ drafts = {}, errors = {} }: State) => (
    <ol>
      <SessionSetRow
        exerciseId="ex-1"
        exerciseName={exerciseName}
        set={set}
        position={2}
        fieldId={(key) => `f-${key}`}
        drafts={drafts}
        errors={errors}
        onFieldInput={vi.fn()}
        onFieldBlur={onFieldBlur}
        onDoneChange={vi.fn()}
      />
    </ol>
  );
  const view = render(row(state));
  return {
    ...view,
    user: userEvent.setup(),
    onFieldBlur,
    pencil: screen.getByRole("button", {
      name: `Edit set 2 of ${exerciseName}`,
    }),
    update: (next: State) => view.rerender(row(next)),
  };
}

export function textboxes(): string[] {
  return screen
    .queryAllByRole("textbox")
    .map((box) => box.getAttribute("aria-label") ?? box.id);
}
