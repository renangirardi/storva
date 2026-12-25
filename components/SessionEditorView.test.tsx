import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type {
  ConfirmFinishResult,
  PrepareFinishResult,
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import { fixtureId } from "@/testing/exerciseFixtures";
import {
  pushDay,
  SAME_DAY,
  sessionOf,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import { openField } from "@/testing/sessionFields";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import SessionEditorView from "./SessionEditorView";

const SAVE_FAILED = "Couldn't save your last change. Try again.";

afterEach(() => {
  vi.useRealTimers();
  delete (document as { visibilityState?: unknown }).visibilityState;
});

// The view's only collaborator is the editor; its own tests use a real one.
function renderView({
  snapshot: partial = {},
  prepare = { status: "ready" },
  confirm = { status: "not-finished" },
}: {
  snapshot?: Partial<SessionEditorSnapshot>;
  prepare?: PrepareFinishResult;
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
    prepareFinish: vi.fn(async () => prepare),
    confirmFinish: vi.fn(async () => confirm),
    discard: vi.fn(async () => true),
  } satisfies SessionEditor;
  const onFinished = vi.fn();
  const onDiscarded = vi.fn();
  const ui = (shown: SessionEditor, shownSession = session) => (
    <SessionEditorView
      editor={shown}
      snapshot={snapshot}
      session={shownSession}
      onFinished={onFinished}
      onDiscarded={onDiscarded}
    />
  );
  const view = render(ui(editor));
  return {
    ...view,
    user: userEvent.setup(),
    ui,
    editor,
    session,
    bench,
    running,
    onFinished,
    onDiscarded,
  };
}

function finishButton() {
  return screen.getByRole("button", { name: "Finish workout" });
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("SessionEditorView", () => {
  it("colours the workout name title in the Workouts accent and still wraps it (ui-palette-refresh criterion 5)", () => {
    const { session } = renderView();

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe(session.workoutName);
    expect(title.style.color).toBe(toRgb(colors.accentWorkouts));
    expect(title.style.overflowWrap).toBe("anywhere");
  });

  it("passes typing, leaving a field and actions to the editor", async () => {
    const { user, editor, bench, session } = renderView();
    await user.type(openField("Load (kg) for set 1 of Bench press"), "5");
    expect(editor.typeText).toHaveBeenCalledWith({
      kind: "load",
      exerciseId: bench.id,
      setId: session.exercises[0].sets[0].id,
      text: "105",
    });
    expect(editor.leaveField).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: "Add set, Bench press" }),
    );
    expect(editor.leaveField).toHaveBeenCalledWith(
      `load-${session.exercises[0].sets[0].id}`,
    );
    expect(editor.act).toHaveBeenCalledWith({
      type: "add-set",
      exerciseId: bench.id,
    });
  });

  it("gives the editor each version of the session", () => {
    const { editor, session, ui, rerender } = renderView();
    expect(editor.sync).toHaveBeenLastCalledWith(session);
    const next = { ...session, workoutName: "Renamed" };

    rerender(ui(editor, next));

    expect(editor.sync).toHaveBeenLastCalledWith(next);
  });

  it("saves drafts on going to the background only", () => {
    const { editor } = renderView();

    setVisibility("visible");
    expect(editor.saveDrafts).not.toHaveBeenCalled();
    setVisibility("hidden");

    expect(editor.saveDrafts).toHaveBeenCalledTimes(1);
  });

  it("tells the editor the screen is going, and stops listening", () => {
    const { editor, unmount } = renderView();
    expect(editor.leaveScreen).not.toHaveBeenCalled();

    unmount();
    setVisibility("hidden");

    expect(editor.leaveScreen).toHaveBeenCalledTimes(1);
    expect(editor.saveDrafts).not.toHaveBeenCalled();
  });

  it.each(["screen", "finish"] as const)(
    "shows a failed save once, for %s",
    (place) => {
      renderView({ snapshot: { saveFailed: place } });

      const alert = screen.getByRole("alert");
      expect(alert.textContent).toBe(SAVE_FAILED);
      const follows =
        finishButton().compareDocumentPosition(alert) &
        Node.DOCUMENT_POSITION_FOLLOWING;
      expect(Boolean(follows)).toBe(place === "finish");
    },
  );

  it("shows the finish message as an alert", () => {
    renderView({ snapshot: { finishMessage: "Mark at least one set done." } });

    expect(screen.getByRole("alert").textContent).toBe(
      "Mark at least one set done.",
    );
  });

  describe("Finish workout", () => {
    it("opens the dialog only when ready", async () => {
      const { user, editor } = renderView();

      await user.click(finishButton());

      expect((await screen.findByRole("dialog")).textContent).toContain(
        "5 sets are not marked done and won't count.",
      );
      expect(editor.confirmFinish).not.toHaveBeenCalled();
    });

    it("stays closed when not ready", async () => {
      const { user, editor } = renderView({ prepare: { status: "not-ready" } });

      await user.click(finishButton());

      await editor.prepareFinish.mock.results[0].value;
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("focuses the invalid field", async () => {
      const key = `load-${fixtureId()}`;
      const { user, editor, session } = renderView({
        prepare: { status: "invalid-field", key },
      });
      editor.prepareFinish.mockResolvedValue({
        status: "invalid-field",
        key: `load-${session.exercises[0].sets[0].id}`,
      });

      await user.click(finishButton());

      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole("textbox", {
            name: "Load (kg) for set 1 of Bench press",
          }),
        ),
      );
    });

    it.each([
      ["minutes", "Minutes"],
      ["seconds", "Seconds"],
    ] as const)("focuses the invalid %s of a duration", async (part, label) => {
      const { user, editor, session } = renderView();
      const key = `duration-${session.exercises[1].sets[0].id}`;
      editor.prepareFinish.mockResolvedValue({ status: "invalid-field", key });
      editor.getSnapshot.mockReturnValue({
        ...editor.getSnapshot(),
        errors: { [key]: { message: "x", parts: [part] } as never },
      });

      await user.click(finishButton());

      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole("textbox", {
            name: `${label} for set 1 of Running`,
          }),
        ),
      );
    });

    it("finishes nothing on Cancel and returns focus", async () => {
      const { user, editor } = renderView();
      await user.click(finishButton());
      await screen.findByRole("dialog");

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(finishButton());
      expect(editor.confirmFinish).not.toHaveBeenCalled();
    });

    it("finishes at the device's time, once for a double tap, and reports it", async () => {
      let answer: (result: ConfirmFinishResult) => void = () => {};
      const { user, editor, onFinished } = renderView({
        confirm: new Promise((resolve) => {
          answer = resolve;
        }),
      });
      await user.click(finishButton());
      await screen.findByRole("dialog");
      const confirm = screen.getByRole<HTMLButtonElement>("button", {
        name: "Finish",
      });

      // Both taps before React can render the disabled button.
      act(() => {
        confirm.click();
        confirm.click();
      });

      expect(editor.confirmFinish).toHaveBeenCalledTimes(1);
      setDeviceClock(SAME_DAY);
      const [now] = editor.confirmFinish.mock.calls[0] as unknown as [
        () => Date,
      ];
      expect(now()).toEqual(SAME_DAY);
      expect(confirm.getAttribute("aria-disabled")).toBe("true");
      await act(async () => answer({ status: "finished", outcomes: [] }));
      expect(onFinished).toHaveBeenCalledExactlyOnceWith("Push day", []);
    });

    it("closes the dialog without reporting when not finished, and can be tried again", async () => {
      const { user, editor, onFinished } = renderView();
      for (const attempt of [1, 2]) {
        await user.click(finishButton());
        await screen.findByRole("dialog");
        await user.click(screen.getByRole("button", { name: "Finish" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(editor.confirmFinish).toHaveBeenCalledTimes(attempt);
      }

      expect(onFinished).not.toHaveBeenCalled();
    });
  });

  it("discards through the editor and reports it", async () => {
    const { user, editor, onDiscarded } = renderView();
    await user.click(screen.getByRole("button", { name: "Discard workout" }));

    fireEvent.click(await screen.findByRole("button", { name: "Discard" }));

    await waitFor(() => expect(onDiscarded).toHaveBeenCalledTimes(1));
    expect(editor.discard).toHaveBeenCalledTimes(1);
  });

  it.each<[string, Partial<SessionEditorSnapshot>]>([
    ["no message", {}],
    ["a failed save", { saveFailed: "screen" }],
    [
      "a failed save and a finish message",
      { saveFailed: "finish", finishMessage: "x" },
    ],
  ])(
    "has no detectable accessibility violations with %s",
    async (_l, snapshot) => {
      const { container } = renderView({ snapshot });

      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("has no detectable accessibility violations with the dialog open", async () => {
    const { user, container } = renderView();
    await user.click(finishButton());
    await screen.findByRole("dialog");

    expect(await axe(container)).toHaveNoViolations();
  });
});
