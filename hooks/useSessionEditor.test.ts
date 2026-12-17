import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { fixtureId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { pushDay, sessionOf } from "@/testing/sessionFixtures";
import { useSessionEditor } from "./useSessionEditor";

const databases = testDatabaseFactory("storva-use-editor-test");

afterEach(() => databases.dispose());

function setUp(first?: InProgressSession, strict = false) {
  const db = databases.open();
  return renderHook(
    ({ current }: { current: InProgressSession | undefined }) =>
      useSessionEditor(db, current),
    {
      initialProps: { current: first },
      wrapper: strict ? StrictMode : undefined,
    },
  );
}

function newSession(): InProgressSession {
  const { workout, bench, running } = pushDay();
  return sessionOf(workout, [bench, running]);
}

function typeInto(
  shown: ReturnType<typeof useSessionEditor>,
  session: InProgressSession,
) {
  act(() =>
    shown?.editor.typeText({
      kind: "load",
      exerciseId: session.exercises[0].exerciseId,
      setId: session.exercises[0].sets[0].id,
      text: "abc",
    }),
  );
}

describe("useSessionEditor", () => {
  it("is null with no database or no session yet", () => {
    expect(setUp().result.current).toBeNull();
    expect(
      renderHook(() => useSessionEditor(null, newSession())).result.current,
    ).toBeNull();
  });

  it.each([false, true])(
    "edits the session shown (StrictMode: %s)",
    (strict) => {
      const session = newSession();
      const { result } = setUp(session, strict);

      expect(result.current?.editor.sessionId).toBe(session.id);
      expect(result.current?.snapshot.session).toBe(session);
    },
  );

  it.each([false, true])(
    "renders again when the editor changes (StrictMode: %s)",
    (strict) => {
      const session = newSession();
      const { result } = setUp(session, strict);

      typeInto(result.current, session);

      expect(Object.values(result.current!.snapshot.drafts)).toEqual([
        { text: "abc" },
      ]);
    },
  );

  it("keeps the editor and its drafts across newer versions of the session", () => {
    const session = newSession();
    const { result, rerender } = setUp(session);
    const { editor } = result.current!;
    typeInto(result.current, session);

    rerender({ current: { ...session, workoutName: "Renamed" } });

    expect(result.current?.editor).toBe(editor);
    expect(Object.keys(result.current!.snapshot.drafts)).toHaveLength(1);
  });

  it("gives another session a new, clean editor (criterion 5f)", () => {
    const session = newSession();
    const { result, rerender } = setUp(session);
    typeInto(result.current, session);
    const first = result.current!.editor;
    const next = { ...session, id: fixtureId() };

    rerender({ current: next });

    expect(result.current?.editor.sessionId).toBe(next.id);
    expect(result.current?.snapshot.drafts).toEqual({});
    // The old editor no longer reaches the screen.
    act(() =>
      first.typeText({
        kind: "load",
        exerciseId: session.exercises[0].exerciseId,
        setId: session.exercises[0].sets[0].id,
        text: "1",
      }),
    );
    expect(result.current?.snapshot.drafts).toEqual({});
  });

  it("keeps the last editor once its session is gone", () => {
    const session = newSession();
    const { result, rerender } = setUp(session);
    typeInto(result.current, session);
    const { editor } = result.current!;

    rerender({ current: undefined });

    expect(result.current?.editor).toBe(editor);
    expect(Object.keys(result.current!.snapshot.errors)).toHaveLength(1);
  });

  it("gives the same session a clean editor when it comes back", () => {
    const session = newSession();
    const { result, rerender } = setUp(session);
    typeInto(result.current, session);
    const { editor } = result.current!;

    rerender({ current: undefined });
    rerender({ current: session });

    expect(result.current?.editor).not.toBe(editor);
    expect(result.current?.snapshot.drafts).toEqual({});
  });
});
