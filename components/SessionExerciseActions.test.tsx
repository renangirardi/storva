import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { sessionActionStyle } from "@/styles/controls";
import { colors, sizing } from "@/styles/tokens";
import { contrastRatio, toRgb } from "@/testing/colors";
import { loadSet } from "@/testing/sessionFixtures";
import SessionExerciseSection from "./SessionExerciseSection";

// session-exercise-actions-icons criteria 2 to 5 for the three buttons under
// an exercise's sets, rendered through SessionExerciseSection.

const ADD = "Add set, Bench press";
const REMOVE = "Remove last set, Bench press";
const DONE = "Mark exercise done, Bench press";
const NOT_DONE = "Mark exercise not done, Bench press";

function entry(
  change: Partial<SessionExercise> = {},
  sets = 2,
): SessionExercise {
  return {
    exerciseId: "00000000-0000-4000-8000-00000000e001",
    exerciseName: "Bench press",
    measurementKind: "load",
    plannedSets: 3,
    restSec: 90,
    done: false,
    sets: Array.from({ length: sets }, () => loadSet(10, 10, false)),
    ...change,
  };
}

function section(value: SessionExercise, current = false) {
  return (
    <SessionExerciseSection
      entry={value}
      fieldId={(key) => `f-${key}`}
      drafts={{}}
      errors={{}}
      current={current}
      onFieldInput={vi.fn()}
      onFieldBlur={vi.fn()}
      onEdit={vi.fn()}
    />
  );
}

function renderSection(value: SessionExercise, current = false) {
  const view = render(section(value, current));
  return {
    user: userEvent.setup(),
    // Re-renders the same section with another stored record.
    rerenderWith: (next: SessionExercise) =>
      view.rerender(section(next, current)),
    ...view,
  };
}

const button = (name: string) => screen.getByRole("button", { name });

/** The colour properties one by one; jsdom rewrites shorthands in cssText. */
function look(control: HTMLElement) {
  const { backgroundColor, borderColor, borderStyle, borderWidth, color } =
    control.style;
  return { backgroundColor, borderColor, borderStyle, borderWidth, color };
}

function stroke(control: HTMLElement) {
  return control.querySelector("svg")?.getAttribute("stroke");
}

describe("icons and names (criterion 2)", () => {
  it.each([
    ["Bench press", true],
    ["Bench press", false],
    ["Running", true],
    ["Running", false],
  ])(
    "gives %s (current: %s) one leading decorative icon per button",
    (name, current) => {
      renderSection(entry({ exerciseName: name }), current);

      for (const [label, icon] of [
        ["Add set", "lucide-plus"],
        ["Remove last set", "lucide-minus"],
        ["Mark exercise done", "lucide-check"],
      ]) {
        const control = button(`${label}, ${name}`);
        const svgs = control.querySelectorAll("svg");
        expect(svgs).toHaveLength(1);
        expect(control.firstChild).toBe(svgs[0]);
        expect(svgs[0].classList.contains(icon)).toBe(true);
        expect(svgs[0].getAttribute("aria-hidden")).toBe("true");
        expect(control.textContent).toBe(label);
      }
    },
  );

  it("keeps the check icon on Mark exercise not done once the entry is done", () => {
    renderSection(entry({ done: true }));

    const control = button(NOT_DONE);
    expect(control.querySelectorAll("svg")).toHaveLength(1);
    expect(control.firstChild).toBe(control.querySelector("svg.lucide-check"));
    expect(control.textContent).toBe("Mark exercise not done");
  });

  it("keeps the buttons in the order Add set, Remove last set, Mark exercise done", () => {
    renderSection(entry());

    const names = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"))
      .filter((n) => [ADD, REMOVE, DONE].includes(n ?? ""));
    expect(names).toEqual([ADD, REMOVE, DONE]);
  });
});

describe("Add set and Remove last set colours (criterion 3)", () => {
  it("shows both outlined with an accent icon while available", () => {
    renderSection(entry());

    for (const name of [ADD, REMOVE]) {
      const control = button(name);
      expect(control.style.backgroundColor).toBe("transparent");
      expect(control.style.borderStyle).toBe("solid");
      expect(control.style.borderColor).toBe(toRgb(colors.borderStrong));
      expect(control.style.color).toBe(toRgb(colors.text));
      expect(stroke(control)).toBe(colors.accentWorkouts);
      expect(control.hasAttribute("aria-disabled")).toBe(false);
    }
  });

  it("mutes Remove last set at one set, keeping aria-disabled and the muted icon", () => {
    renderSection(entry({}, 1));

    const control = button(REMOVE);
    expect(control.getAttribute("aria-disabled")).toBe("true");
    expect(control.style.borderColor).toBe(toRgb(colors.border));
    expect(control.style.color).toBe(toRgb(colors.textMuted));
    expect(stroke(control)).toBe("currentColor");
    expect(button(ADD).style.borderColor).toBe(toRgb(colors.borderStrong));
  });

  it("mutes Add set at 20 sets, pointing at the hint, while Remove last set keeps its accent icon", () => {
    renderSection(entry({}, 20));

    const add = button(ADD);
    expect(add.getAttribute("aria-disabled")).toBe("true");
    expect(add.style.borderColor).toBe(toRgb(colors.border));
    expect(add.style.color).toBe(toRgb(colors.textMuted));
    expect(stroke(add)).toBe("currentColor");
    const hint = document.getElementById(
      add.getAttribute("aria-describedby") ?? "",
    );
    expect(hint?.textContent).toBeTruthy();
    expect(stroke(button(REMOVE))).toBe(colors.accentWorkouts);
  });

  it("restores Remove last set's first look after two sets, one removed, one added (round trip)", () => {
    const { rerenderWith } = renderSection(entry({}, 2));
    const first = look(button(REMOVE));

    rerenderWith(entry({}, 1));
    expect(button(REMOVE).style.borderColor).toBe(toRgb(colors.border));
    rerenderWith(entry({}, 2));

    expect(look(button(REMOVE))).toEqual(first);
    expect(button(REMOVE).style.borderColor).toBe(toRgb(colors.borderStrong));
    expect(stroke(button(REMOVE))).toBe(colors.accentWorkouts);
    expect(button(REMOVE).hasAttribute("aria-disabled")).toBe(false);
  });

  it("restores Add set's first look going from 20 sets to 19 (round trip)", () => {
    const { rerenderWith } = renderSection(entry({}, 19));
    const first = look(button(ADD));

    rerenderWith(entry({}, 20));
    expect(button(ADD).style.borderColor).toBe(toRgb(colors.border));
    rerenderWith(entry({}, 19));

    expect(look(button(ADD))).toEqual(first);
    expect(button(ADD).style.borderColor).toBe(toRgb(colors.borderStrong));
  });

  it("renders at 20 sets, then 19, with the full look", () => {
    const { rerenderWith } = renderSection(entry({}, 20));

    rerenderWith(entry({}, 19));

    expect(button(ADD).style.borderColor).toBe(toRgb(colors.borderStrong));
    expect(button(ADD).style.color).toBe(toRgb(colors.text));
    expect(stroke(button(ADD))).toBe(colors.accentWorkouts);
  });
});

describe("Mark exercise done look (criterion 4)", () => {
  it("is outlined with a success icon while the entry is not done", () => {
    renderSection(entry());

    const control = button(DONE);
    expect(control.style.backgroundColor).toBe("transparent");
    expect(control.style.borderColor).toBe(toRgb(colors.borderStrong));
    expect(control.style.color).toBe(toRgb(colors.text));
    expect(stroke(control)).toBe(colors.success);
  });

  it("is a solid success fill with a background icon once done", () => {
    renderSection(entry({ done: true }));

    const control = button(NOT_DONE);
    expect(control.style.backgroundColor).toBe(toRgb(colors.success));
    expect(control.style.borderColor).toBe(toRgb(colors.success));
    expect(control.style.color).toBe(toRgb(colors.background));
    expect(stroke(control)).toBe(colors.background);
  });

  it("restores the first look after done, then not done (round trip)", () => {
    const { rerenderWith } = renderSection(entry());
    const first = look(button(DONE));

    rerenderWith(entry({ done: true }));
    expect(button(NOT_DONE).style.backgroundColor).toBe(toRgb(colors.success));
    rerenderWith(entry());

    expect(look(button(DONE))).toEqual(first);
    expect(button(DONE).style.borderColor).toBe(toRgb(colors.borderStrong));
    expect(stroke(button(DONE))).toBe(colors.success);
  });

  it("fills a dimmed, done section the same as a current one (edge case)", () => {
    renderSection(entry({ done: true }), false);

    expect(button(NOT_DONE).style.backgroundColor).toBe(toRgb(colors.success));
  });

  it("fills the button when done with sets still undone (edge case)", () => {
    renderSection(entry({ done: true }, 3));

    expect(button(NOT_DONE).style.backgroundColor).toBe(toRgb(colors.success));
  });

  it("sets no aria-pressed on either state", () => {
    const { rerenderWith } = renderSection(entry());
    expect(button(DONE).hasAttribute("aria-pressed")).toBe(false);

    rerenderWith(entry({ done: true }));

    expect(button(NOT_DONE).hasAttribute("aria-pressed")).toBe(false);
  });
});

describe("sessionActionStyle (criterion 3 and 4, longhands)", () => {
  it.each(["outline", "unavailable", "on"] as const)(
    "never sets the border shorthand in the %s look",
    (kind) => {
      const style = sessionActionStyle(kind);

      expect(style).not.toHaveProperty("border");
      expect(style.borderWidth).toBe(1);
      expect(style.borderStyle).toBe("solid");
    },
  );

  it("sets a border colour in every look so none can go stale", () => {
    for (const kind of ["outline", "unavailable", "on"] as const) {
      expect(sessionActionStyle(kind).borderColor).toBeTruthy();
    }
  });
});

describe("accessibility (criterion 5)", () => {
  it.each([[ADD], [REMOVE], [DONE]])(
    "keeps %s at the touch target size with no disabling attribute",
    (name) => {
      renderSection(entry());

      const control = button(name);
      expect(control.style.minHeight).toBe(`${sizing.touchTarget}px`);
      expect(control.style.minWidth).toBe(`${sizing.touchTarget}px`);
      for (const attr of ["disabled", "inert", "tabindex"]) {
        expect(control.hasAttribute(attr)).toBe(false);
      }
    },
  );

  it("leaves an unavailable button focusable and without disabled or tabindex", async () => {
    const { user } = renderSection(entry({}, 1));

    await user.tab();
    await user.tab();

    const control = button(REMOVE);
    expect(control.hasAttribute("disabled")).toBe(false);
    expect(control.hasAttribute("tabindex")).toBe(false);
    control.focus();
    expect(document.activeElement).toBe(control);
  });

  it.each([
    ["the borderStrong outline", colors.borderStrong, "surface", 3],
    ["the borderStrong outline", colors.borderStrong, "background", 3],
    ["the accentWorkouts icon", colors.accentWorkouts, "surface", 3],
    ["the accentWorkouts icon", colors.accentWorkouts, "background", 3],
    ["the success icon", colors.success, "surface", 3],
    ["the success icon", colors.success, "background", 3],
    ["the success fill", colors.success, "surface", 3],
    ["the success fill", colors.success, "background", 3],
    ["the text label", colors.text, "surface", 4.5],
    ["the text label", colors.text, "background", 4.5],
  ] as const)("keeps %s at least %d:1 on %s", (_n, fg, surface, min) => {
    expect(contrastRatio(fg, colors[surface])).toBeGreaterThanOrEqual(min);
  });

  it("keeps the background icon 3:1 and label 4.5:1 on the success fill", () => {
    expect(
      contrastRatio(colors.background, colors.success),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(colors.background, colors.success),
    ).toBeGreaterThanOrEqual(3);
  });

  it("passes axe not done with one set", async () => {
    const { container } = renderSection(entry({}, 1), true);

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("behavior (edge cases)", () => {
  it("does not send an edit from an unavailable Remove last set", async () => {
    const onEdit = vi.fn();
    render(
      <SessionExerciseSection
        entry={entry({}, 1)}
        fieldId={(key) => `f-${key}`}
        drafts={{}}
        errors={{}}
        current
        onFieldInput={vi.fn()}
        onFieldBlur={vi.fn()}
        onEdit={onEdit}
      />,
    );

    await userEvent.setup().click(button(REMOVE));

    expect(onEdit).not.toHaveBeenCalled();
  });
});
