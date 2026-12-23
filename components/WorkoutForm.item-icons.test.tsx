import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { Exercise } from "@/lib/domain/exercise";
import type { WorkoutFormValues } from "@/lib/domain/validateWorkoutForm";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { fixtureId, loadExercise } from "@/testing/exerciseFixtures";
import { formItem } from "@/testing/workoutFixtures";
import WorkoutForm from "./WorkoutForm";
import WorkoutItemRow from "./WorkoutItemRow";

// workout-form-item-actions-icons, criteria 2, 3 and 5.

const BENCH = loadExercise("Bench press");
const SQUAT = loadExercise("Squat");
const INCLINE = { ...BENCH, name: "Incline press" };
const ICONS = [
  ["Move up", "lucide-arrow-up"],
  ["Move down", "lucide-arrow-down"],
  ["Remove", "lucide-trash-2"],
] as const;

function renderForm(
  items: WorkoutFormValues["items"],
  exercises: readonly Exercise[] = [BENCH, SQUAT],
) {
  const initialValues = { name: "Push day", items };
  const props = {
    initialValues,
    exercises,
    unreadableIds: new Set(),
    existingWorkouts: [],
    onSave: vi.fn(async () => ({ status: "saved" }) as const),
  };
  const user = userEvent.setup();
  const view = render(<WorkoutForm {...props} />);
  return { user, ...view, props };
}

function threeItems() {
  return [formItem(BENCH.id), formItem(fixtureId()), formItem(SQUAT.id)];
}

function btn(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

function names(label: string): string[] {
  return [`Move up, ${label}`, `Move down, ${label}`, `Remove ${label}`];
}

describe("item action buttons: icons and names (criterion 2)", () => {
  it.each(["Bench press", "Missing exercise", "Squat"])(
    "gives %s three icon-only buttons in order with the right icons",
    (label) => {
      renderForm(threeItems());

      const buttons = names(label).map(btn);
      buttons.forEach((button, index) => {
        expect(button.children).toHaveLength(1);
        const svg = button.children[0];
        expect(svg.tagName.toLowerCase()).toBe("svg");
        expect(svg.classList.contains(ICONS[index][1])).toBe(true);
        expect(svg.getAttribute("aria-hidden")).toBe("true");
        expect(button.textContent).toBe("");
        expect(button.getAttribute("aria-label")).toBe(names(label)[index]);
        expect(button.hasAttribute("title")).toBe(false);
        expect(button.hasAttribute("aria-describedby")).toBe(false);
      });
      expect(
        buttons[0].compareDocumentPosition(buttons[1]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        buttons[1].compareDocumentPosition(buttons[2]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    },
  );

  it("updates all three names when the exercise is renamed", () => {
    const items = [formItem(BENCH.id)];
    const { rerender, props } = renderForm(items);

    rerender(<WorkoutForm {...props} exercises={[INCLINE]} />);

    for (const name of names("Incline press")) {
      expect(btn(name)).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: /Bench press/ })).toBeNull();
  });

  it("never sets disabled, inert or tabindex on the three buttons", () => {
    renderForm([formItem(BENCH.id)]);

    for (const name of names("Bench press")) {
      const button = btn(name);
      expect(button.disabled).toBe(false);
      expect(button.hasAttribute("inert")).toBe(false);
      expect(button.hasAttribute("tabindex")).toBe(false);
    }
  });
});

describe("item action buttons: style and unavailable look (criterion 3)", () => {
  function expectAvailable(button: HTMLButtonElement) {
    expect(button.getAttribute("aria-disabled")).toBeNull();
    expect(button.style.minWidth).toBe("48px");
    expect(button.style.minHeight).toBe("48px");
    expect(button.style.padding).toBe("0px");
    expect(button.style.flexShrink).toBe("0");
    expect(button.style.backgroundColor).toBe("transparent");
    expect(button.style.borderStyle).toBe("solid");
    expect(button.style.borderColor).toBe(toRgb(colors.borderStrong));
    expect(button.querySelector("svg")?.getAttribute("stroke")).toBe(
      colors.accentWorkouts,
    );
  }

  function expectUnavailable(button: HTMLButtonElement) {
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.style.borderColor).toBe(toRgb(colors.border));
    expect(button.style.color).toBe(toRgb(colors.textMuted));
    expect(button.querySelector("svg")?.getAttribute("stroke")).toBe(
      "currentColor",
    );
    expect(button.style.minWidth).toBe("48px");
    expect(button.style.minHeight).toBe("48px");
  }

  it("styles every button of a middle item as available", () => {
    renderForm(threeItems());

    for (const name of names("Missing exercise")) {
      expectAvailable(btn(name));
    }
  });

  it("uses no border shorthand on the three buttons", () => {
    renderForm(threeItems());

    for (const name of names("Bench press")) {
      expect(btn(name).style.borderWidth).toBe("1px");
    }
  });

  it("mutes Move up on the first item and Move down on the last", () => {
    renderForm(threeItems());

    expectUnavailable(btn("Move up, Bench press"));
    expectAvailable(btn("Move down, Bench press"));
    expectUnavailable(btn("Move down, Squat"));
    expectAvailable(btn("Move up, Squat"));
    expectAvailable(btn("Remove Bench press"));
  });

  it("mutes both moves on a single item and keeps Remove accented", () => {
    renderForm([formItem(BENCH.id)]);

    expectUnavailable(btn("Move up, Bench press"));
    expectUnavailable(btn("Move down, Bench press"));
    expectAvailable(btn("Remove Bench press"));
  });

  it("restores Move up of B exactly after it leaves and returns to the middle", async () => {
    const exercises = [BENCH, SQUAT, loadExercise("Deadlift")];
    const { user } = renderForm(
      exercises.map((exercise) => formItem(exercise.id)),
      exercises,
    );
    const snapshot = (name: string) => {
      const button = btn(name);
      const svg = button.querySelector("svg");
      return {
        borderStyle: button.style.borderStyle,
        borderWidth: button.style.borderWidth,
        borderColor: button.style.borderColor,
        color: button.style.color,
        stroke: svg?.getAttribute("stroke"),
      };
    };
    const first = {
      up: snapshot("Move up, Squat"),
      down: snapshot("Move down, Squat"),
    };

    await user.click(btn("Move up, Squat"));
    await user.click(btn("Move down, Squat"));
    expect(snapshot("Move up, Squat")).toEqual(first.up);
    expect(snapshot("Move down, Squat")).toEqual(first.down);

    await user.click(btn("Move down, Squat"));
    expectUnavailable(btn("Move down, Squat"));
    await user.click(btn("Move up, Squat"));
    expect(snapshot("Move down, Squat")).toEqual(first.down);
    expect(snapshot("Move up, Squat")).toEqual(first.up);
  });

  it("keeps the unavailable button focused and inert after a move to the top", async () => {
    const { user } = renderForm(threeItems());

    await user.click(btn("Move up, Missing exercise"));

    const moved = btn("Move up, Missing exercise");
    expect(document.activeElement).toBe(moved);
    expectUnavailable(moved);
  });

  it("lays out the actions row with an 8px gap and Remove at the end", () => {
    renderForm([formItem(BENCH.id)]);

    const remove = btn("Remove Bench press");
    expect(remove.style.marginInlineStart).toBe("auto");
    expect((remove.parentElement as HTMLElement).style.gap).toBe("8px");
    expect(btn("Move up, Bench press").parentElement).toBe(
      remove.parentElement,
    );
  });
});

describe("item action buttons: accessibility (criterion 5)", () => {
  function renderRow(
    exercise: Exercise | undefined,
    position: number,
    count: number,
  ) {
    return render(
      <ol>
        <WorkoutItemRow
          item={formItem(BENCH.id, "4")}
          exercise={exercise}
          isUnreadable={false}
          position={position}
          count={count}
          ids={{ sets: "s", moveUp: "u", moveDown: "d", remove: "r" }}
          onSetsChange={vi.fn()}
          onMove={vi.fn()}
          onRemove={vi.fn()}
        />
      </ol>,
    );
  }

  it.each([
    ["a first item of two", BENCH, 1, 2],
    ["a middle item", BENCH, 2, 3],
    ["a single item", BENCH, 1, 1],
    ["a missing exercise", undefined, 1, 1],
  ] as const)(
    "passes axe for %s",
    async (_label, exercise, position, count) => {
      const { container } = renderRow(exercise, position, count);

      expect(await axe(container)).toHaveNoViolations();
    },
  );
});
