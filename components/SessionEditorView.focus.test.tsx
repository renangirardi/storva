import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type {
  SessionEditor,
  SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import { sessionFieldKey } from "@/lib/domain/parseSessionField";
import type {
  InProgressSession,
  SessionExercise,
} from "@/lib/domain/workoutSession";
import { loadExercise } from "@/testing/exerciseFixtures";
import { openField, shownField } from "@/testing/sessionFields";
import { loadSet, pushDay, sessionOf } from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { colors, sizing } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import SessionEditorView from "./SessionEditorView";

// session-current-exercise-focus: which section is current and how the two
// section styles render (criteria 2, 6, 7, 8, 10 and 12). SessionScreen
// .focus.test.tsx covers the highlight moving with real saves.
const NAMES = ["Bench press", "Running", "Overhead press"];

/** Bench press (load), Running (duration), Overhead press (load). */
function threeExercises(): InProgressSession {
  const { bench, running } = pushDay();
  const press = loadExercise("Overhead press");
  const workout = storedWorkout("Push day", [bench.id, running.id, press.id], {
    plannedSets: [3, 2, 3],
  });
  return sessionOf(workout, [bench, running, press]);
}

function withDone(
  session: InProgressSession,
  done: readonly boolean[],
): InProgressSession {
  return {
    ...session,
    exercises: session.exercises.map((entry, i) => ({
      ...entry,
      done: done[i],
    })),
  };
}

function withEntries(
  session: InProgressSession,
  change: (entry: SessionExercise) => SessionExercise,
): InProgressSession {
  return { ...session, exercises: session.exercises.map(change) };
}

function renderView(
  session: InProgressSession = threeExercises(),
  partial: Partial<SessionEditorSnapshot> = {},
) {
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
    prepareFinish: vi.fn(async () => ({ status: "ready" }) as const),
    confirmFinish: vi.fn(async () => ({ status: "not-finished" }) as const),
    discard: vi.fn(async () => true),
  } satisfies SessionEditor;
  const view = render(
    <SessionEditorView
      editor={editor}
      snapshot={snapshot}
      session={session}
      onFinished={vi.fn()}
      onDiscarded={vi.fn()}
    />,
  );
  return { ...view, session };
}

function region(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

function currentMarkers(section: HTMLElement): HTMLElement[] {
  return within(section).queryAllByText("Current", { selector: "span" });
}

describe("SessionEditorView current exercise (session-current-exercise-focus)", () => {
  it("criterion 2: with none done, only the first region is current and shows Current", () => {
    renderView();

    const [first, ...others] = NAMES.map(region);
    expect(first.getAttribute("aria-current")).toBe("step");
    expect(currentMarkers(first)).toHaveLength(1);
    for (const other of others) {
      expect(other.hasAttribute("aria-current")).toBe(false);
      expect(within(other).queryByText(/Current/)).toBeNull();
    }
  });

  it("criterion 2: with every entry done, no region is current and no Current text shows", () => {
    renderView(withDone(threeExercises(), [true, true, true]));

    for (const section of NAMES.map(region)) {
      expect(section.hasAttribute("aria-current")).toBe(false);
      expect(section.style.color).toBe(toRgb(colors.textMuted));
    }
    expect(screen.queryByText(/Current/)).toBeNull();
  });

  it("makes the first not-done entry current in a mixed session", () => {
    renderView(withDone(threeExercises(), [true, false, false]));

    expect(region("Running").getAttribute("aria-current")).toBe("step");
    expect(region("Bench press").hasAttribute("aria-current")).toBe(false);
    expect(region("Overhead press").hasAttribute("aria-current")).toBe(false);
  });

  it("keeps an entry with every set done but done: false current (edge case)", () => {
    const session = withEntries(threeExercises(), (entry) => ({
      ...entry,
      sets: entry.sets.map((set) => ({ ...set, done: true })),
    }));
    renderView(session);

    expect(region("Bench press").getAttribute("aria-current")).toBe("step");
  });

  it("one exercise: current until done, then nothing is current (edge case)", () => {
    const { bench } = pushDay();
    const one = sessionOf(storedWorkout("Solo", [bench.id]), [bench]);
    const view = renderView(one);
    expect(region("Bench press").getAttribute("aria-current")).toBe("step");

    view.unmount();
    renderView(withDone(one, [true]));

    expect(region("Bench press").hasAttribute("aria-current")).toBe(false);
    expect(screen.queryByText("Current")).toBeNull();
  });

  it("does not move the highlight for drafts or field errors on the current entry (edge case)", () => {
    const session = threeExercises();
    const load1Key = sessionFieldKey({
      kind: "load",
      exerciseId: session.exercises[0].exerciseId,
      setId: session.exercises[0].sets[0].id,
    });
    renderView(session, {
      drafts: { [load1Key]: { text: "abc" } },
      errors: { [load1Key]: { message: "Enter a whole number." } },
    });

    expect(region("Bench press").getAttribute("aria-current")).toBe("step");
  });

  it("criterion 6: styles the current section on surface with the Workouts accent", () => {
    renderView();
    const section = region("Bench press");

    expect(section.tagName).toBe("SECTION");
    expect(section.style.backgroundColor).toBe(toRgb(colors.surface));
    expect(section.style.color).toBe(toRgb(colors.text));
    expect(section.style.borderTopColor).toBe(toRgb(colors.accentWorkouts));
    expect(section.style.borderLeftColor).toBe(toRgb(colors.accentWorkouts));
    expect(section.style.borderLeftWidth).toBe(`${sizing.accentBar}px`);
    const [marker] = currentMarkers(section);
    expect(marker.style.borderWidth).toBe("1px");
    expect(marker.style.borderColor).toBe(toRgb(colors.accentWorkouts));
    expect(marker.style.color).toBe(toRgb(colors.text));
  });

  it("puts the Current marker in the progress line, outside the heading", () => {
    renderView();
    const [marker] = currentMarkers(region("Bench press"));

    expect(marker.closest("p")?.textContent).toContain("sets done");
    expect(marker.closest("h2")).toBeNull();
  });

  it("criterion 7: dims the other sections by colour, with the current section's padding and border widths", () => {
    renderView();
    const current = region("Bench press");
    const dimmed = region("Running");

    expect(dimmed.style.backgroundColor).toBe("transparent");
    expect(dimmed.style.color).toBe(toRgb(colors.textMuted));
    expect(dimmed.style.borderTopColor).toBe(toRgb(colors.border));
    expect(dimmed.style.borderLeftColor).toBe(toRgb(colors.border));
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
      expect(dimmed.style[`padding${side}`]).toBe(
        current.style[`padding${side}`],
      );
      expect(dimmed.style[`border${side}Width`]).toBe(
        current.style[`border${side}Width`],
      );
    }
    expect(dimmed.style.marginBottom).toBe(current.style.marginBottom);
  });

  it("criterion 8: gives a dimmed section's controls the same inline styles as the current one's", () => {
    renderView();
    const current = within(region("Bench press"));
    const dimmed = within(region("Overhead press"));
    const pairs = [
      ["textbox", "Load (kg) for set 1 of"],
      ["checkbox", "Done, set 1 of"],
      ["button", "Add set,"],
      ["button", "Remove last set,"],
      ["button", "Mark exercise done,"],
    ] as const;

    for (const name of ["Bench press", "Overhead press"]) {
      openField(`Load (kg) for set 1 of ${name}`, region(name));
    }
    for (const [role, prefix] of pairs) {
      const a = current.getByRole(role, { name: `${prefix} Bench press` });
      const b = dimmed.getByRole(role, { name: `${prefix} Overhead press` });
      expect(b.style.cssText).toBe(a.style.cssText);
    }
    const load = shownField(
      "Load (kg) for set 1 of Overhead press",
      region("Overhead press"),
    );
    expect(load.style.color).toBe(toRgb(colors.text));
    expect(load.style.border).toBe(`1px solid ${toRgb(colors.borderStrong)}`);
  });

  it("criterion 8: keeps an unavailable button's style in a dimmed section", () => {
    const oneSet = withEntries(threeExercises(), (entry) => ({
      ...entry,
      sets: entry.sets.slice(0, 1),
    }));
    renderView(oneSet);
    const name = (exercise: string) => `Remove last set, ${exercise}`;
    const current = within(region("Bench press")).getByRole("button", {
      name: name("Bench press"),
    });
    const dimmed = within(region("Overhead press")).getByRole("button", {
      name: name("Overhead press"),
    });

    expect(dimmed.getAttribute("aria-disabled")).toBe("true");
    expect(dimmed.style.cssText).toBe(current.style.cssText);
    expect(dimmed.style.color).toBe(toRgb(colors.textMuted));
  });

  it("criterion 8: adds no opacity, filter, disabled, inert, hidden or aria-hidden to any section", () => {
    renderView(withDone(threeExercises(), [true, false, false]));

    for (const section of NAMES.map(region)) {
      for (const element of [section, ...section.querySelectorAll("*")]) {
        const style = (element as HTMLElement).style;
        expect(style.opacity === "" || Number(style.opacity) >= 1).toBe(true);
        expect(style.filter).toBe("");
        for (const attribute of ["disabled", "inert", "hidden"]) {
          expect(element.hasAttribute(attribute)).toBe(false);
        }
        // Only the decorative icons were hidden before this feature.
        if (element.hasAttribute("aria-hidden")) {
          expect(element.closest("svg")).not.toBeNull();
        }
      }
    }
  });

  it("keeps a field error in a dimmed section on alertBoxStyle (edge case)", () => {
    const session = threeExercises();
    const errorKey = sessionFieldKey({
      kind: "duration",
      exerciseId: session.exercises[1].exerciseId,
      setId: session.exercises[1].sets[0].id,
    });
    renderView(session, {
      errors: { [errorKey]: { message: "Enter a whole number." } },
    });

    const alert = within(region("Running")).getByRole("alert");
    expect(alert.style.backgroundColor).toBe(toRgb(colors.danger));
    expect(alert.style.color).toBe(toRgb(colors.text));
  });

  it("criterion 10: names every region and h2 by its exercise name alone", () => {
    renderView();

    expect(screen.getAllByRole("region")).toHaveLength(NAMES.length);
    for (const name of NAMES) {
      const section = region(name);
      expect(
        within(section).getByRole("heading", { level: 2 }).textContent,
      ).toBe(name);
    }
  });

  it.each([
    ["none started", [false, false, false]],
    ["mid-session", [true, false, false]],
    ["all done", [true, true, true]],
  ])("criterion 12: has no axe violations with %s", async (_, done) => {
    const session = withDone(threeExercises(), done);
    const { container } = renderView({
      ...session,
      exercises: session.exercises.with(0, {
        ...session.exercises[0],
        sets: [loadSet(10, 10, true), loadSet(10, 10, false)],
      }),
    });

    expect(await axe(container)).toHaveNoViolations();
  });
});
