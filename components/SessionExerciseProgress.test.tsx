import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { colors } from "@/styles/tokens";
import { loadSet } from "@/testing/sessionFixtures";
import { toRgb } from "@/testing/colors";
import SessionExerciseProgress from "./SessionExerciseProgress";

// session-rest-read-only criterion 1: the rest is read-only text on the
// progress line, between "N of M sets done" and the markers.

function entry(change: Partial<SessionExercise> = {}): SessionExercise {
  return {
    exerciseId: "00000000-0000-4000-8000-00000000e001",
    exerciseName: "Bench press",
    measurementKind: "load",
    plannedSets: 3,
    restSec: 90,
    done: false,
    sets: [loadSet(10, 10, false), loadSet(10, 10, false)],
    ...change,
  };
}

describe("SessionExerciseProgress rest", () => {
  it("shows Rest <n>s in muted italic, with no control", () => {
    render(<SessionExerciseProgress entry={entry()} current={false} />);

    const rest = screen.getByText("Rest 90s");
    expect(rest.style.fontStyle).toBe("italic");
    expect(rest.style.color).toBe(toRgb(colors.textMuted));
    expect(rest.style.fontSize).toBe("");
    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(screen.queryAllByRole("textbox")).toEqual([]);
  });

  it("sits after the sets done and before the markers", () => {
    render(<SessionExerciseProgress entry={entry({ done: true })} current />);

    const texts = Array.from(
      screen.getByText("Rest 90s").parentElement!.children,
    ).map((child) => child.textContent);
    expect(texts).toEqual(["0 of 2 sets done", "Rest 90s", "Current", "Done"]);
  });

  it("shows a rest of 0 as Rest 0s", () => {
    render(
      <SessionExerciseProgress entry={entry({ restSec: 0 })} current={false} />,
    );

    expect(screen.getByText("Rest 0s")).toBeTruthy();
  });
  it("shows Rest 1800s and lets the line wrap with both markers", () => {
    render(
      <SessionExerciseProgress
        entry={entry({ restSec: 1800, done: true })}
        current
      />,
    );

    const line = screen.getByText("Rest 1800s").parentElement!;
    expect(line.style.flexWrap).toBe("wrap");
    expect(Array.from(line.children).map((c) => c.textContent)).toEqual([
      "0 of 2 sets done",
      "Rest 1800s",
      "Current",
      "Done",
    ]);
  });
});
