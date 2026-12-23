import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  AVAILABLE_SECONDARY_LOOK,
  inlineLook,
  UNAVAILABLE_SECONDARY_LOOK,
  watchStyleWarnings,
} from "@/testing/buttonLooks";
import SetsStepper from "./SetsStepper";

function renderStepper(value: string, error?: string) {
  const onChange = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <SetsStepper
      id="sets"
      exerciseName="Bench press"
      value={value}
      onChange={onChange}
      error={error}
    />,
  );
  return { onChange, user, ...view };
}

describe("SetsStepper", () => {
  it("names the field and buttons after the exercise (criterion 10)", () => {
    renderStepper("3");

    expect(
      screen.getByRole("textbox", { name: "Sets for Bench press" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Fewer sets for Bench press" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "More sets for Bench press" }),
    ).toBeTruthy();
  });

  it("uses a numeric keyboard", () => {
    renderStepper("3");

    expect(screen.getByRole("textbox").getAttribute("inputmode")).toBe(
      "numeric",
    );
  });

  it("steps abc up to 4", async () => {
    const { user, onChange } = renderStepper("abc");

    await user.click(screen.getByRole("button", { name: /^More/ }));

    expect(onChange).toHaveBeenCalledWith("4");
  });

  it("steps 0 up to 2", async () => {
    const { user, onChange } = renderStepper("0");

    await user.click(screen.getByRole("button", { name: /^More/ }));

    expect(onChange).toHaveBeenCalledWith("2");
  });

  it("steps a typed 25 up to 20 rather than leaving + unavailable", async () => {
    const { user, onChange } = renderStepper("25");
    const more = screen.getByRole("button", { name: /^More/ });

    expect(more.getAttribute("aria-disabled")).toBeNull();
    await user.click(more);

    expect(onChange).toHaveBeenCalledWith("20");
  });

  it("steps a typed 0 down to 1 rather than leaving − unavailable", async () => {
    const { user, onChange } = renderStepper("0");
    const fewer = screen.getByRole("button", { name: /^Fewer/ });

    expect(fewer.getAttribute("aria-disabled")).toBeNull();
    await user.click(fewer);

    expect(onChange).toHaveBeenCalledWith("1");
  });

  it("does not change the value when + is unavailable at 20", async () => {
    const { user, onChange } = renderStepper("20");
    const more = screen.getByRole("button", { name: /^More/ });

    await user.click(more);

    expect(more.getAttribute("aria-disabled")).toBe("true");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not change the value when − is unavailable at 1", async () => {
    const { user, onChange } = renderStepper("1");
    const fewer = screen.getByRole("button", { name: /^Fewer/ });

    await user.click(fewer);

    expect(fewer.getAttribute("aria-disabled")).toBe("true");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports typed text without changing it", async () => {
    const { user, onChange } = renderStepper("");

    await user.type(screen.getByRole("textbox"), "7");

    expect(onChange).toHaveBeenCalledWith("7");
  });

  it("links an error to the field", () => {
    renderStepper("abc", "Sets must be a whole number from 1 to 20.");

    const field = screen.getByRole("textbox");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toBe("sets-error");
    expect(screen.getByRole("alert").id).toBe("sets-error");
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container } = renderStepper("3", "Enter the number of sets.");

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("SetsStepper outline after being unavailable (secondary-button-border-longhands)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function Harness({ initial }: { initial: string }) {
    const [value, setValue] = useState(initial);
    return (
      <SetsStepper
        id="sets"
        exerciseName="Bench press"
        value={value}
        onChange={setValue}
      />
    );
  }

  function renderHeld(initial: string) {
    const user = userEvent.setup();
    render(<Harness initial={initial} />);
    const fewer = screen.getByRole("button", { name: /^Fewer/ });
    const more = screen.getByRole("button", { name: /^More/ });
    return { user, fewer, more };
  }

  it.each([
    { from: "2", away: "fewer", back: "more", limit: 1 },
    { from: "19", away: "more", back: "fewer", limit: 20 },
  ] as const)(
    "restores the $away button's borderStrong outline after it was unavailable at $limit (criterion 2)",
    async ({ from, away, back }) => {
      const { user, ...buttons } = renderHeld(from);
      const button = buttons[away];
      const first = inlineLook(button);
      expect(first).toEqual(AVAILABLE_SECONDARY_LOOK);
      const styleWarnings = watchStyleWarnings();

      await user.click(button);
      expect(inlineLook(button)).toEqual(UNAVAILABLE_SECONDARY_LOOK);
      await user.click(buttons[back]);

      expect(button.isConnected).toBe(true);
      expect.soft(inlineLook(button)).toEqual(first);
      expect.soft(styleWarnings()).toEqual([]);
    },
  );

  it("shows the borderStrong outline when a button unavailable from the first render becomes available (edge case)", async () => {
    const { user, fewer, more } = renderHeld("1");
    expect(inlineLook(fewer)).toEqual(UNAVAILABLE_SECONDARY_LOOK);
    const styleWarnings = watchStyleWarnings();

    await user.click(more);

    expect.soft(inlineLook(fewer)).toEqual(AVAILABLE_SECONDARY_LOOK);
    expect.soft(styleWarnings()).toEqual([]);
  });

  it("shows the borderStrong outline when typing 5 over 1 makes − available (edge case)", async () => {
    const { user, fewer } = renderHeld("1");
    const styleWarnings = watchStyleWarnings();

    await user.type(screen.getByRole("textbox"), "5", {
      initialSelectionStart: 0,
      initialSelectionEnd: 1,
    });

    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("5");
    expect.soft(inlineLook(fewer)).toEqual(AVAILABLE_SECONDARY_LOOK);
    expect.soft(styleWarnings()).toEqual([]);
  });
});
