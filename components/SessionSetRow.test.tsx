import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { SessionFieldDraft } from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import type { SessionSet } from "@/lib/domain/workoutSession";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import SessionSetRow from "./SessionSetRow";

const LOAD_SET: SessionSet = {
  id: "set-a",
  kind: "load",
  loadKg: 12.5,
  reps: 8,
  done: false,
};
const DURATION_SET: SessionSet = {
  id: "set-b",
  kind: "duration",
  durationSec: 95,
  done: true,
};

function renderRow(
  set: SessionSet,
  {
    drafts = {},
    errors = {},
    exerciseName = "Bench press",
  }: {
    drafts?: Record<string, SessionFieldDraft>;
    errors?: Record<string, ExerciseFieldError>;
    exerciseName?: string;
  } = {},
) {
  const handlers = {
    onFieldInput: vi.fn(),
    onFieldBlur: vi.fn(),
    onDoneChange: vi.fn(),
  };
  const user = userEvent.setup();
  const view = render(
    <ol>
      <SessionSetRow
        exerciseId="ex-1"
        exerciseName={exerciseName}
        set={set}
        position={2}
        fieldId={(key) => `f-${key}`}
        drafts={drafts}
        errors={errors}
        {...handlers}
      />
    </ol>,
  );
  return { user, ...handlers, ...view };
}

describe("SessionSetRow", () => {
  it("divides the row from the one above with borderStrong (ui-palette-refresh criterion 3)", () => {
    renderRow(LOAD_SET);

    expect(screen.getByRole("listitem").style.borderTopColor).toBe(
      toRgb(colors.borderStrong),
    );
  });

  it("shows a load set's stored values, labelled with the set and exercise", () => {
    renderRow(LOAD_SET);

    expect(screen.getByText("Set 2")).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Load (kg) for set 2 of Bench press",
      }).value,
    ).toBe("12.5");
    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Reps for set 2 of Bench press",
      }).value,
    ).toBe("8");
  });

  it("shows a duration set as minutes and seconds", () => {
    renderRow(DURATION_SET, { exerciseName: "Running" });

    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Minutes for set 2 of Running",
      }).value,
    ).toBe("1");
    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Seconds for set 2 of Running",
      }).value,
    ).toBe("35");
  });

  it("shows a draft's text instead of the stored value", () => {
    renderRow(LOAD_SET, { drafts: { "reps-set-a": { text: "1x" } } });

    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Reps for set 2 of Bench press",
      }).value,
    ).toBe("1x");
  });

  it("hands each change to onFieldInput with the field it came from", async () => {
    const { user, onFieldInput } = renderRow(LOAD_SET);

    await user.type(
      screen.getByRole("textbox", { name: "Reps for set 2 of Bench press" }),
      "0",
    );

    expect(onFieldInput).toHaveBeenCalledWith({
      kind: "reps",
      exerciseId: "ex-1",
      setId: "set-a",
      text: "80",
    });
  });

  it("sends both duration texts when one of them changes", async () => {
    const { user, onFieldInput } = renderRow(DURATION_SET, {
      exerciseName: "Running",
    });

    await user.type(
      screen.getByRole("textbox", { name: "Seconds for set 2 of Running" }),
      "5",
    );

    expect(onFieldInput).toHaveBeenCalledWith({
      kind: "duration",
      exerciseId: "ex-1",
      setId: "set-b",
      minutes: "1",
      seconds: "355",
    });
  });

  it("reports a blur only when focus leaves both duration inputs", async () => {
    const { user, onFieldBlur } = renderRow(DURATION_SET, {
      exerciseName: "Running",
    });
    await user.click(
      screen.getByRole("textbox", { name: "Minutes for set 2 of Running" }),
    );

    await user.tab();
    expect(onFieldBlur).not.toHaveBeenCalled();
    await user.tab();

    expect(onFieldBlur).toHaveBeenCalledWith("duration-set-b");
  });

  it("reports the Done checkbox and names it Done, set 2 of Bench press", async () => {
    const { user, onDoneChange } = renderRow(LOAD_SET);

    await user.click(
      screen.getByRole("checkbox", { name: "Done, set 2 of Bench press" }),
    );

    expect(onDoneChange).toHaveBeenCalledWith(true);
  });

  it("shows a field error below its field", () => {
    renderRow(LOAD_SET, {
      errors: { "load-set-a": { message: "Load must be a number." } },
    });

    const load = screen.getByRole("textbox", {
      name: "Load (kg) for set 2 of Bench press",
    });
    expect(load.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe(
      "Load must be a number.",
    );
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = renderRow(DURATION_SET, {
      errors: {
        "duration-set-b": {
          message: "Seconds must be from 0 to 59.",
          parts: ["seconds"],
        },
      },
    });

    expect(await axe(container)).toHaveNoViolations();
  });
});
