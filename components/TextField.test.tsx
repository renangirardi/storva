import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import TextField, { type TextFieldProps } from "./TextField";

function ControlledField(props: Partial<TextFieldProps>) {
  const [value, setValue] = useState("");
  return (
    <TextField
      id="name"
      label="Name"
      value={value}
      onChange={setValue}
      {...props}
    />
  );
}

describe("TextField", () => {
  it("bounds the input with borderStrong (ui-palette-refresh criterion 3)", () => {
    render(<ControlledField />);

    expect(
      screen.getByRole("textbox", { name: "Name" }).style.borderColor,
    ).toBe(toRgb(colors.borderStrong));
  });

  it("labels the input", () => {
    render(<ControlledField />);

    expect(screen.getByRole("textbox", { name: "Name" })).toBeTruthy();
  });

  it("reports each change with the input's text", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TextField id="name" label="Name" value="" onChange={onChange} />);

    await user.type(screen.getByRole("textbox", { name: "Name" }), "a");

    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("shows what the user types when controlled", async () => {
    const user = userEvent.setup();
    render(<ControlledField />);
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Name",
    });

    await user.type(input, "Squat");

    expect(input.value).toBe("Squat");
  });

  it("passes the numeric keyboard hint through", () => {
    render(<ControlledField inputMode="numeric" />);

    expect(screen.getByRole("textbox").getAttribute("inputmode")).toBe(
      "numeric",
    );
  });

  it("turns autocomplete off by default", () => {
    render(<ControlledField />);

    expect(screen.getByRole("textbox").getAttribute("autocomplete")).toBe(
      "off",
    );
  });

  it("is not marked invalid without an error", () => {
    render(<ControlledField />);
    const input = screen.getByRole("textbox");

    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBeNull();
  });

  it("marks the input invalid and links it to the error shown below it", () => {
    render(<ControlledField error="Enter a name." />);
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Name",
    });

    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toBe(
      "Enter a name.",
    );
    expect(screen.getByRole("alert").textContent).toBe("Enter a name.");
  });

  it("has no detectable accessibility violations with an error", async () => {
    const { container } = render(<ControlledField error="Enter a name." />);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("adds screen-reader context after the visible label (workout-session scope item 4)", () => {
    render(<ControlledField label="Reps" labelContext="for set 2 of Squat" />);

    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Reps for set 2 of Squat",
    });
    expect(input.labels?.[0]?.firstChild?.textContent).toBe("Reps");
  });

  it("reports when the field loses focus", async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(<ControlledField onBlur={onBlur} />);
    await user.click(screen.getByRole("textbox"));

    await user.tab();

    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
