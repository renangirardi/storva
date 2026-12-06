import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { loadSet } from "@/testing/sessionFixtures";
import { openField } from "@/testing/sessionFields";
import SessionExerciseSection from "./SessionExerciseSection";

function entry(change: Partial<SessionExercise> = {}): SessionExercise {
  return {
    exerciseId: "00000000-0000-4000-8000-00000000e001",
    exerciseName: "Bench press",
    measurementKind: "load",
    plannedSets: 3,
    restSec: 90,
    done: false,
    sets: [loadSet(10, 10, true), loadSet(10, 10, false)],
    ...change,
  };
}

function renderSection(value: SessionExercise, current = false) {
  const handlers = {
    onFieldInput: vi.fn(),
    onFieldBlur: vi.fn(),
    onEdit: vi.fn(),
  };
  const user = userEvent.setup();
  const view = render(
    <SessionExerciseSection
      entry={value}
      fieldId={(key) => `f-${key}`}
      drafts={{}}
      errors={{}}
      current={current}
      {...handlers}
    />,
  );
  return { user, ...handlers, ...view };
}

describe("SessionExerciseSection", () => {
  it("shows its progress, without the Done marker while not done", () => {
    renderSection(entry());

    expect(screen.getByText("1 of 2 sets done")).toBeTruthy();
    expect(screen.queryByText("Done", { selector: "span" })).toBeNull();
  });

  it("shows the Done marker and Mark exercise not done once done", () => {
    renderSection(entry({ done: true }));

    expect(screen.getByText("Done", { selector: "span" })).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Mark exercise not done, Bench press",
      }).textContent,
    ).toBe("Mark exercise not done");
  });

  it.each([
    ["Add set, Bench press", { type: "add-set" }],
    ["Remove last set, Bench press", { type: "remove-last-set" }],
    ["Mark exercise done, Bench press", { type: "exercise-done", done: true }],
  ])("sends %s as an edit", async (name, edit) => {
    const value = entry();
    const { user, onEdit } = renderSection(value);

    await user.click(screen.getByRole("button", { name }));

    expect(onEdit).toHaveBeenCalledWith({
      exerciseId: value.exerciseId,
      ...edit,
    });
  });

  it("sends a set's Done checkbox as a set-done edit", async () => {
    const value = entry();
    const { user, onEdit } = renderSection(value);

    await user.click(
      screen.getByRole("checkbox", { name: "Done, set 2 of Bench press" }),
    );

    expect(onEdit).toHaveBeenCalledWith({
      type: "set-done",
      exerciseId: value.exerciseId,
      setId: value.sets[1].id,
      done: true,
    });
  });

  it("makes Add set unavailable at 20 sets, pointing to the hint, and ignores taps", async () => {
    const { user, onEdit } = renderSection(
      entry({ sets: Array.from({ length: 20 }, () => loadSet(10, 10)) }),
    );
    const add = screen.getByRole("button", { name: "Add set, Bench press" });

    await user.click(add);

    expect(add.getAttribute("aria-disabled")).toBe("true");
    expect(
      document.getElementById(add.getAttribute("aria-describedby") ?? "")
        ?.textContent,
    ).toBe("An exercise can have at most 20 sets.");
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("makes Remove last set unavailable with one set and ignores taps", async () => {
    const { user, onEdit } = renderSection(entry({ sets: [loadSet(10, 10)] }));
    const remove = screen.getByRole("button", {
      name: "Remove last set, Bench press",
    });

    await user.click(remove);

    expect(remove.getAttribute("aria-disabled")).toBe("true");
    expect(onEdit).not.toHaveBeenCalled();
    expect(
      screen.queryByText("An exercise can have at most 20 sets."),
    ).toBeNull();
  });

  it("hands rest changes to onFieldInput", async () => {
    const value = entry();
    const { user, onFieldInput } = renderSection(value);

    await user.type(openField("Rest (seconds) for Bench press"), "5");

    expect(onFieldInput).toHaveBeenCalledWith({
      kind: "rest",
      exerciseId: value.exerciseId,
      text: "905",
    });
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = renderSection(
      entry({
        done: true,
        sets: Array.from({ length: 20 }, () => loadSet(10, 10)),
      }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
