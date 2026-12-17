import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { colors, radius, spacing } from "@/styles/tokens";
import { contrastRatio, toRgb } from "@/testing/colors";
import { loadSet } from "@/testing/sessionFixtures";
import SessionProgressBar from "./SessionProgressBar";

// session-progress-bar criteria 2, 3, 9, 10, 13 and the Edge cases.
function entries(done: number, total: number): SessionExercise[] {
  const sets = Array.from({ length: total }, (_, i) =>
    loadSet(10, 5, i < done),
  );
  return [{ sets } as unknown as SessionExercise];
}

function bar(): HTMLElement {
  return screen.getByRole("progressbar", { name: "Workout progress" });
}

function fill(): HTMLElement {
  return bar().firstElementChild as HTMLElement;
}

function band(): HTMLElement {
  return bar().parentElement as HTMLElement;
}

describe("SessionProgressBar", () => {
  it("exposes the value attributes and fill width for 2 of 5 (criteria 2, 3)", () => {
    render(<SessionProgressBar exercises={entries(2, 5)} />);

    expect(bar().getAttribute("aria-valuemin")).toBe("0");
    expect(bar().getAttribute("aria-valuemax")).toBe("5");
    expect(bar().getAttribute("aria-valuenow")).toBe("2");
    expect(bar().getAttribute("aria-valuetext")).toBe("2 of 5 sets done");
    expect(fill().style.width).toBe("40%");
  });

  it("fills 0% with nothing done and 100% with everything done (criterion 3)", () => {
    const view = render(<SessionProgressBar exercises={entries(0, 5)} />);
    expect(fill().style.width).toBe("0%");

    view.rerender(<SessionProgressBar exercises={entries(5, 5)} />);
    expect(fill().style.width).toBe("100%");
    expect(bar().getAttribute("aria-valuetext")).toBe("5 of 5 sets done");
  });

  it("does not special-case 1 of 1 sets done (scope item 2)", () => {
    render(<SessionProgressBar exercises={entries(1, 1)} />);

    expect(bar().getAttribute("aria-valuetext")).toBe("1 of 1 sets done");
    expect(fill().style.width).toBe("100%");
  });

  it("keeps the width unrounded (scope item 2)", () => {
    render(<SessionProgressBar exercises={entries(1, 3)} />);

    expect(parseFloat(fill().style.width)).toBeCloseTo(100 / 3, 3);
  });

  it("shows an empty track, not NaN%, for a session with no sets (edge case)", () => {
    render(<SessionProgressBar exercises={[]} />);

    expect(fill().style.width).toBe("0%");
    expect(bar().getAttribute("aria-valuemax")).toBe("0");
    expect(bar().getAttribute("aria-valuetext")).toBe("0 of 0 sets done");
  });

  it("shows about 0.17% for one set of 600 (edge case)", () => {
    const sets = Array.from({ length: 600 }, (_, i) => loadSet(1, 1, i === 0));
    render(
      <SessionProgressBar
        exercises={[{ sets } as unknown as SessionExercise]}
      />,
    );

    expect(parseFloat(fill().style.width)).toBeCloseTo(100 / 600, 3);
    expect(bar().getAttribute("aria-valuetext")).toBe("1 of 600 sets done");
  });

  it("puts the track in a sticky top-0 band on the background with spacing.sm padding (criterion 9)", () => {
    render(<SessionProgressBar exercises={entries(0, 5)} />);

    expect(band().style.position).toBe("sticky");
    expect(band().style.top).toBe("0px");
    expect(band().style.background).toBe(toRgb(colors.background));
    expect(band().style.paddingTop).toBe(`${spacing.sm}px`);
    expect(band().style.paddingBottom).toBe(`${spacing.sm}px`);
  });

  it("styles the track and fill from the tokens, with no transition (criterion 10)", () => {
    render(<SessionProgressBar exercises={entries(1, 5)} />);

    expect(bar().style.background).toBe(toRgb(colors.surface));
    expect(bar().style.border).toBe(`1px solid ${toRgb(colors.borderStrong)}`);
    expect(bar().style.borderRadius).toBe(`${radius.pill}px`);
    expect(bar().style.height).toBe(`${spacing.sm}px`);
    expect(fill().style.background).toBe(toRgb(colors.accentWorkouts));
    expect(fill().style.borderRadius).toBe(`${radius.pill}px`);
    expect(fill().style.transition).toBe("");
    expect(bar().style.transition).toBe("");
  });

  it("clips the fill to the track and sizes the border inside the height (decision)", () => {
    render(<SessionProgressBar exercises={entries(1, 5)} />);

    expect(bar().style.overflow).toBe("hidden");
    expect(bar().style.boxSizing).toBe("border-box");
  });

  it("has no text node and no svg (criterion 10)", () => {
    render(<SessionProgressBar exercises={entries(2, 5)} />);

    expect(band().textContent).toBe("");
    expect(band().querySelector("svg")).toBeNull();
  });

  it("reaches 3:1 for the fill on the track and the outline on the page (criterion 13)", () => {
    expect(
      contrastRatio(colors.accentWorkouts, colors.surface),
    ).toBeGreaterThanOrEqual(3);
    expect(
      contrastRatio(colors.borderStrong, colors.background),
    ).toBeGreaterThanOrEqual(3);
  });
});
