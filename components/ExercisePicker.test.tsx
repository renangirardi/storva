import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { Exercise } from "@/lib/domain/exercise";
import type { WorkoutFormItem } from "@/lib/domain/workoutFormItems";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import {
  AVAILABLE_SECONDARY_LOOK,
  inlineLook,
  UNAVAILABLE_SECONDARY_LOOK,
  watchStyleWarnings,
} from "@/testing/buttonLooks";
import { fixtureId, loadExercise } from "@/testing/exerciseFixtures";
import { formItem } from "@/testing/workoutFixtures";
import ExercisePicker from "./ExercisePicker";

const BENCH = loadExercise("Bench press");
const CAFE = loadExercise("Café walk");
const SQUAT = loadExercise("Squat");

function renderPicker(
  items: readonly WorkoutFormItem[] = [],
  exercises: readonly Exercise[] = [BENCH, CAFE, SQUAT],
) {
  const onAdd = vi.fn();
  const onClose = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <ExercisePicker
      open
      exercises={exercises}
      items={items}
      onAdd={onAdd}
      onClose={onClose}
      returnFocusRef={createRef()}
    />,
  );
  return { onAdd, onClose, user, ...view };
}

function option(name: string) {
  return within(screen.getByRole("dialog")).getByRole("button", {
    name: new RegExp(`^${name}`),
  });
}

describe("ExercisePicker", () => {
  it("is a dialog headed Add exercises, with focus on the filter", () => {
    renderPicker();

    expect(screen.getByRole("dialog", { name: "Add exercises" })).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Filter exercises" }),
    );
  });

  it("adds an available exercise", async () => {
    const { user, onAdd } = renderPicker();

    await user.click(option("Squat"));

    expect(onAdd).toHaveBeenCalledWith(SQUAT.id);
  });

  it("shows an added exercise as Added and does not add it again", async () => {
    const { user, onAdd } = renderPicker([formItem(BENCH.id)]);

    await user.click(option("Bench press"));

    expect(option("Bench press").textContent).toContain("Added");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("disables every exercise not yet added at 30", async () => {
    const items = Array.from({ length: 30 }, () => formItem(fixtureId()));
    const { user, onAdd } = renderPicker(items);

    await user.click(option("Squat"));

    expect(option("Squat").getAttribute("aria-disabled")).toBe("true");
    expect(option("Squat").textContent).not.toContain("Added");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("bounds its panel and each exercise option with borderStrong (ui-palette-refresh criterion 3)", () => {
    renderPicker();

    expect(screen.getByRole("dialog").style.borderColor).toBe(
      toRgb(colors.borderStrong),
    );
    expect(option("Bench press").style.borderColor).toBe(
      toRgb(colors.borderStrong),
    );
  });

  it("keeps an inactive option at the limit on border, not borderStrong (ui-palette-refresh edge case)", () => {
    renderPicker(Array.from({ length: 30 }, () => formItem(fixtureId())));

    expect(option("Squat").getAttribute("aria-disabled")).toBe("true");
    expect(option("Squat").style.borderColor).toBe(toRgb(colors.border));
    expect(option("Squat").style.color).toBe(toRgb(colors.textMuted));
  });

  it("filters ignoring accents", async () => {
    const { user } = renderPicker();

    await user.type(
      screen.getByRole("textbox", { name: "Filter exercises" }),
      "cafe",
    );

    expect(
      within(screen.getByRole("list"))
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual([expect.stringMatching(/^Café walk/)]);
  });

  it("says when the library is empty", () => {
    renderPicker([], []);

    expect(screen.getByText("No exercises to add.")).toBeTruthy();
  });

  it("asks to close on Done", async () => {
    const { user, onClose } = renderPicker();

    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("asks to close on Escape", () => {
    const { onClose } = renderPicker();

    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container } = renderPicker([formItem(BENCH.id)]);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows exercise names with markup as plain text", () => {
    renderPicker([], [loadExercise("<b>Legs</b>")]);

    const row = option("<b>Legs</b>");
    expect(row.querySelector("b")).toBeNull();
  });

  describe("in a browser with native modal dialogs", () => {
    // Minimal stand-in for the browser's dialog API: the open attribute plus
    // the `close` event that a real `close()` fires.
    const showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    const close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    });

    beforeEach(() => {
      showModal.mockClear();
      close.mockClear();
      Object.assign(HTMLDialogElement.prototype, { showModal, close });
    });

    afterEach(() => {
      const prototype = HTMLDialogElement.prototype as Partial<
        Pick<HTMLDialogElement, "showModal" | "close">
      >;
      delete prototype.showModal;
      delete prototype.close;
    });

    function Harness() {
      const [open, setOpen] = useState(false);
      const addRef = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={addRef} type="button" onClick={() => setOpen(true)}>
            Add exercise
          </button>
          <ExercisePicker
            open={open}
            exercises={[BENCH]}
            items={[]}
            onAdd={vi.fn()}
            onClose={() => setOpen(false)}
            returnFocusRef={addRef}
          />
        </>
      );
    }

    it("opens with showModal, which makes the rest of the page inert", async () => {
      const user = userEvent.setup();
      render(<Harness />);

      await user.click(screen.getByRole("button", { name: "Add exercise" }));

      expect(showModal).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Filter exercises" }),
      );
    });

    it("closes with close() on Done and returns focus to Add exercise", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("button", { name: "Add exercise" }));

      await user.click(screen.getByRole("button", { name: "Done" }));

      expect(close).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Add exercise" }),
      );
    });

    it("tells the parent when the browser closes it on its own", async () => {
      const user = userEvent.setup();
      render(<Harness />);
      await user.click(screen.getByRole("button", { name: "Add exercise" }));

      act(() => {
        screen.getByRole<HTMLDialogElement>("dialog").close();
      });

      // The parent's state followed: opening again calls showModal again.
      expect(screen.queryByRole("dialog")).toBeNull();
      await user.click(screen.getByRole("button", { name: "Add exercise" }));
      expect(showModal).toHaveBeenCalledTimes(2);
    });
  });
});

describe("ExercisePicker at the 30-exercise limit (criterion 14)", () => {
  const LIMIT_HINT = "A workout can have at most 30 exercises.";

  it("shows the hint and points every unavailable new row at it", () => {
    const items = [
      formItem(BENCH.id),
      ...Array.from({ length: 29 }, () => formItem(fixtureId())),
    ];
    renderPicker(items);

    const hint = within(screen.getByRole("dialog")).getByText(LIMIT_HINT);
    expect(option("Squat").getAttribute("aria-describedby")).toBe(hint.id);
    expect(option("Café walk").getAttribute("aria-describedby")).toBe(hint.id);
    expect(option("Bench press").getAttribute("aria-describedby")).toBeNull();
  });

  it("shows no hint below 30", () => {
    renderPicker(Array.from({ length: 29 }, () => formItem(fixtureId())));

    expect(screen.queryByText(LIMIT_HINT)).toBeNull();
    expect(option("Squat").getAttribute("aria-describedby")).toBeNull();
  });

  it("drops the hint when the count goes back below 30", () => {
    const items = Array.from({ length: 30 }, () => formItem(fixtureId()));
    const { rerender } = renderPicker(items);

    rerender(
      <ExercisePicker
        open
        exercises={[BENCH, CAFE, SQUAT]}
        items={items.slice(1)}
        onAdd={vi.fn()}
        onClose={vi.fn()}
        returnFocusRef={createRef()}
      />,
    );

    expect(screen.queryByText(LIMIT_HINT)).toBeNull();
    expect(option("Squat").getAttribute("aria-describedby")).toBeNull();
  });

  it("renders no hint while closed, even at 30", () => {
    const items = Array.from({ length: 30 }, () => formItem(fixtureId()));

    render(
      <ExercisePicker
        open={false}
        exercises={[BENCH, CAFE, SQUAT]}
        items={items}
        onAdd={vi.fn()}
        onClose={vi.fn()}
        returnFocusRef={createRef()}
      />,
    );

    expect(
      Array.from(document.querySelectorAll("p")).filter(
        (p) => p.textContent === LIMIT_HINT,
      ),
    ).toHaveLength(0);
  });
});

describe("ExercisePicker option outline after being unavailable (secondary-button-border-longhands)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const others = Array.from({ length: 29 }, () => formItem(fixtureId()));

  it.each([
    {
      state: "added and then no longer added",
      availableItems: [],
      unavailableItems: [formItem(SQUAT.id)],
    },
    {
      state: "at the 30-item limit and then at 29 items",
      availableItems: others,
      unavailableItems: [...others, formItem(fixtureId())],
    },
  ])(
    "restores the Squat option's borderStrong outline after it was $state (criterion 4)",
    ({ availableItems, unavailableItems }) => {
      const { rerender } = renderPicker(availableItems);
      const squat = option("Squat");
      const first = inlineLook(squat);
      expect(first).toEqual(AVAILABLE_SECONDARY_LOOK);
      const styleWarnings = watchStyleWarnings();
      const withItems = (items: readonly WorkoutFormItem[]) => (
        <ExercisePicker
          open
          exercises={[BENCH, CAFE, SQUAT]}
          items={items}
          onAdd={vi.fn()}
          onClose={vi.fn()}
          returnFocusRef={createRef()}
        />
      );

      rerender(withItems(unavailableItems));
      expect(inlineLook(squat)).toEqual(UNAVAILABLE_SECONDARY_LOOK);
      rerender(withItems(availableItems));

      expect(option("Squat")).toBe(squat);
      expect.soft(inlineLook(squat)).toEqual(first);
      expect.soft(styleWarnings()).toEqual([]);
    },
  );
});
