import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type {
  PrepareFinishResult,
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import { pushDay, sessionOf } from "@/testing/sessionFixtures";
import { shownField } from "@/testing/sessionFields";
import SessionEditorView from "./SessionEditorView";

// session-edit-sets-on-demand criterion 4: Finish workout focuses an invalid
// set field even while its row is closed. The editor is a stub so the shown
// snapshot can hold the row closed while prepareFinish names its field.

function renderView(
  key: (ids: string[]) => string,
  error?: ExerciseFieldError,
) {
  const { workout, bench, running } = pushDay();
  const session = sessionOf(workout, [bench, running]);
  const ids = session.exercises.flatMap((e) => e.sets.map((s) => s.id));
  const fieldKey = key(ids);
  const snapshot: SessionEditorSnapshot = {
    session,
    drafts: {},
    errors: {},
    saveFailed: null,
    finishMessage: null,
    refused: false,
    changeRefused: false,
    hasUnsavedDraft: false,
    ending: false,
  };
  const prepare: PrepareFinishResult = {
    status: "invalid-field",
    key: fieldKey,
  };
  const editor = {
    sessionId: session.id,
    subscribe: vi.fn(() => () => undefined),
    getSnapshot: vi.fn(() => ({
      ...snapshot,
      errors: error ? { [fieldKey]: error } : {},
    })),
    sync: vi.fn(),
    typeText: vi.fn(),
    leaveField: vi.fn(),
    act: vi.fn(),
    saveDrafts: vi.fn(),
    leaveScreen: vi.fn(),
    prepareFinish: vi.fn(async () => prepare),
    confirmFinish: vi.fn(async () => ({ status: "not-finished" }) as const),
    discard: vi.fn(async () => true),
  } satisfies SessionEditor;
  render(
    <SessionEditorView
      editor={editor}
      snapshot={snapshot}
      session={session}
      onFinished={vi.fn()}
      onDiscarded={vi.fn()}
    />,
  );
  return userEvent.setup();
}

function pencil(name: string): HTMLElement {
  return screen.getByRole("button", { name: `Edit ${name}` });
}

describe("SessionEditorView Finish workout reveal (session-edit-sets-on-demand)", () => {
  it("criterion 4: opens a closed load row and focuses its invalid Reps", async () => {
    const user = renderView((ids) => `reps-${ids[1]}`);
    expect(pencil("set 2 of Bench press").getAttribute("aria-expanded")).toBe(
      "false",
    );

    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        shownField("Reps for set 2 of Bench press"),
      ),
    );
    expect(pencil("set 2 of Bench press").getAttribute("aria-expanded")).toBe(
      "true",
    );
    expect(pencil("set 1 of Bench press").getAttribute("aria-expanded")).toBe(
      "false",
    );
  });

  it("criterion 4: opens a closed duration row on the part its error names", async () => {
    const user = renderView((ids) => `duration-${ids[4]}`, {
      message: "Seconds must be from 0 to 59.",
      parts: ["seconds"],
    });

    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        shownField("Seconds for set 2 of Running"),
      ),
    );
  });
});
