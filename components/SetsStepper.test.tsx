import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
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
