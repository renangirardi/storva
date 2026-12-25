import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type {
  ConfirmFinishResult,
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import { expectLeadingActionIcon, expectNoIcon } from "@/testing/actionIcon";
import { pushDay, sessionOf } from "@/testing/sessionFixtures";
import SessionEditorView from "./SessionEditorView";

// ui-icons-actions-lists criteria 2 and 3: the finish and discard icons on
// the session screen. The view's only collaborator is the editor, stubbed
// here as in SessionEditorView.test.tsx; this file holds only the icon checks.
function renderView({
  snapshot: partial = {},
  confirm = { status: "not-finished" },
}: {
  snapshot?: Partial<SessionEditorSnapshot>;
  confirm?: ConfirmFinishResult | Promise<ConfirmFinishResult>;
} = {}) {
  const { workout, bench, running } = pushDay();
  const session = sessionOf(workout, [bench, running]);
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
    ...partial,
  };
  const editor = {
    sessionId: session.id,
    subscribe: vi.fn(() => () => undefined),
    getSnapshot: vi.fn(() => snapshot),
    sync: vi.fn(),
    typeText: vi.fn(),
    leaveField: vi.fn(),
    act: vi.fn(),
    saveDrafts: vi.fn(),
    leaveScreen: vi.fn(),
    prepareFinish: vi.fn(async () => ({ status: "ready" as const })),
    confirmFinish: vi.fn(async () => confirm),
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
  return { user: userEvent.setup() };
}

function finishButton() {
  return screen.getByRole("button", { name: "Finish workout" });
}

describe("SessionEditorView icons (ui-icons-actions-lists criteria 2 and 3)", () => {
  it("puts the finish icon first in Finish workout, keeping its text and name", () => {
    renderView();

    expectLeadingActionIcon(finishButton(), "lucide-flag");
    expect(finishButton().textContent).toBe("Finish workout");
  });

  it("puts the finish icon first in the dialog's Finish and none in Cancel", async () => {
    const { user } = renderView();

    await user.click(finishButton());
    await screen.findByRole("dialog");

    const confirm = screen.getByRole("button", { name: "Finish" });
    expectLeadingActionIcon(confirm, "lucide-flag");
    expect(confirm.textContent).toBe("Finish");
    expectNoIcon(screen.getByRole("button", { name: "Cancel" }));
  });

  it("keeps the finish icon while the dialog's Finish is disabled mid-finish (edge case)", async () => {
    let answer: (result: ConfirmFinishResult) => void = () => {};
    const { user } = renderView({
      confirm: new Promise((resolve) => {
        answer = resolve;
      }),
    });
    await user.click(finishButton());
    await screen.findByRole("dialog");
    const confirm = screen.getByRole<HTMLButtonElement>("button", {
      name: "Finish",
    });

    act(() => confirm.click());

    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    expectLeadingActionIcon(confirm, "lucide-flag");
    await act(async () => answer({ status: "not-finished" }));
  });

  it("keeps the finish icon beside a failed-finish alert (failure case)", () => {
    renderView({ snapshot: { saveFailed: "finish", finishMessage: "x" } });

    expectLeadingActionIcon(finishButton(), "lucide-flag");
    expect(finishButton().textContent).toBe("Finish workout");
  });

  it("gives the session's Discard workout the discard icon too (edge case: same component on several screens)", () => {
    renderView();

    expectLeadingActionIcon(
      screen.getByRole("button", { name: "Discard workout" }),
      "lucide-x",
    );
  });
});
