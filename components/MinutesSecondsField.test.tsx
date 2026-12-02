import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import MinutesSecondsField from "./MinutesSecondsField";

function renderField(
  props: {
    error?: ExerciseFieldError;
    onMinutesChange?: (value: string) => void;
    onSecondsChange?: (value: string) => void;
  } = {},
) {
  return render(
    <MinutesSecondsField
      id="duration"
      legend="Default duration"
      minutes="1"
      seconds="30"
      onMinutesChange={props.onMinutesChange ?? vi.fn()}
      onSecondsChange={props.onSecondsChange ?? vi.fn()}
      error={props.error}
    />,
  );
}

describe("MinutesSecondsField", () => {
  it("groups two labelled numeric inputs under the legend", () => {
    renderField();

    const group = screen.getByRole("group", { name: "Default duration" });
    const minutes = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Minutes",
    });
    const seconds = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Seconds",
    });
    expect(group.contains(minutes) && group.contains(seconds)).toBe(true);
    expect([minutes.value, seconds.value]).toEqual(["1", "30"]);
    expect(minutes.getAttribute("inputmode")).toBe("numeric");
    expect(seconds.getAttribute("inputmode")).toBe("numeric");
  });

  it("reports a change to Minutes only to the minutes handler", async () => {
    const user = userEvent.setup();
    const onMinutesChange = vi.fn();
    const onSecondsChange = vi.fn();
    renderField({ onMinutesChange, onSecondsChange });

    await user.type(screen.getByRole("textbox", { name: "Minutes" }), "5");

    expect(onMinutesChange).toHaveBeenCalledWith("15");
    expect(onSecondsChange).not.toHaveBeenCalled();
  });

  it("reports a change to Seconds only to the seconds handler", async () => {
    const user = userEvent.setup();
    const onMinutesChange = vi.fn();
    const onSecondsChange = vi.fn();
    renderField({ onMinutesChange, onSecondsChange });

    await user.type(screen.getByRole("textbox", { name: "Seconds" }), "0");

    expect(onSecondsChange).toHaveBeenCalledWith("300");
    expect(onMinutesChange).not.toHaveBeenCalled();
  });

  it("marks only the part at fault invalid, linking both to the message", () => {
    renderField({
      error: { message: "Seconds must be from 0 to 59.", parts: ["seconds"] },
    });

    const minutes = screen.getByRole("textbox", { name: "Minutes" });
    const seconds = screen.getByRole("textbox", { name: "Seconds" });
    expect(minutes.getAttribute("aria-invalid")).toBeNull();
    expect(seconds.getAttribute("aria-invalid")).toBe("true");
    const describedBy = seconds.getAttribute("aria-describedby") ?? "";
    expect(minutes.getAttribute("aria-describedby")).toBe(describedBy);
    expect(document.getElementById(describedBy)?.textContent).toBe(
      "Seconds must be from 0 to 59.",
    );
  });

  it("shows no message and no invalid marks without an error", () => {
    renderField();

    expect(screen.queryByRole("alert")).toBeNull();
    for (const input of screen.getAllByRole("textbox")) {
      expect(input.getAttribute("aria-invalid")).toBeNull();
    }
  });

  it("has no detectable accessibility violations with an error", async () => {
    const { container } = renderField({
      error: { message: "Enter a duration.", parts: ["minutes", "seconds"] },
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  describe("labelContext and onBlur (workout-session scope item 4)", () => {
    function renderWithContext(onBlur = vi.fn()) {
      render(
        <>
          <MinutesSecondsField
            id="duration"
            legend="Duration"
            minutes="1"
            seconds="30"
            onMinutesChange={vi.fn()}
            onSecondsChange={vi.fn()}
            labelContext="for set 2 of Running"
            onBlur={onBlur}
          />
          <button type="button">After</button>
        </>,
      );
      return onBlur;
    }

    it("adds the context after each visible label", () => {
      renderWithContext();

      expect(
        screen.getByRole("textbox", { name: "Minutes for set 2 of Running" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("textbox", { name: "Seconds for set 2 of Running" }),
      ).toBeTruthy();
    });

    it("reports a blur only once focus leaves both inputs", async () => {
      const user = userEvent.setup();
      const onBlur = renderWithContext();
      await user.click(
        screen.getByRole("textbox", { name: "Minutes for set 2 of Running" }),
      );

      await user.tab();
      expect(onBlur).not.toHaveBeenCalled();
      await user.tab();

      expect(onBlur).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "After" }),
      );
    });
  });
});
