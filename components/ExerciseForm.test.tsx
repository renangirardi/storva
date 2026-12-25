import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  EXERCISE_MESSAGES,
  type Exercise,
  type ExerciseInput,
  type MeasurementKind,
} from "@/lib/domain/exercise";
import {
  createExerciseFormValues,
  type ExerciseFormValues,
} from "@/lib/domain/validateExerciseForm";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import {
  FIXTURE_CREATED_AT,
  FIXTURE_MUSCLE_GROUP_ID,
  loadExercise,
  validDurationFormValues,
  validLoadFormValues,
} from "@/testing/exerciseFixtures";
import { expectLeadingActionIcon } from "@/testing/actionIcon";
import ExerciseForm, { type ExerciseSaveOutcome } from "./ExerciseForm";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Setup only: the form now needs the muscle group list to render. */
const CHEST: MuscleGroup = {
  id: FIXTURE_MUSCLE_GROUP_ID,
  name: "Peito",
  createdAt: FIXTURE_CREATED_AT,
  updatedAt: FIXTURE_CREATED_AT,
};

interface RenderOptions {
  muscleGroups?: MuscleGroup[];
  initialValues?: ExerciseFormValues;
  fixedKind?: MeasurementKind;
  existing?: Exercise[];
  currentId?: string;
  onSave?: (input: ExerciseInput) => Promise<ExerciseSaveOutcome>;
}

function renderForm({
  initialValues = createExerciseFormValues(),
  fixedKind,
  existing = [],
  currentId,
  muscleGroups = [CHEST],
  onSave = vi.fn(async () => "saved" as const),
}: RenderOptions = {}) {
  const user = userEvent.setup();
  const view = render(
    <ExerciseForm
      initialValues={initialValues}
      fixedKind={fixedKind}
      existingExercises={existing}
      currentId={currentId}
      muscleGroups={muscleGroups}
      onSave={onSave}
    />,
  );
  return { user, onSave, ...view };
}

function input(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name });
}

/** What Dexie rejects with when storage is full. */
function quotaError(): Error {
  return Object.assign(new Error("Quota exceeded"), {
    name: "QuotaExceededError",
  });
}

function saveButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
}

async function replaceText(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  text: string,
) {
  await user.clear(input(label));
  if (text !== "") {
    await user.type(input(label), text);
  }
}

/**
 * The field is marked invalid, its message is linked with
 * aria-describedby, and that message comes after the field in the page.
 */
function expectFieldError(label: string, message: string): void {
  const field = input(label);
  expect(field.getAttribute("aria-invalid")).toBe("true");
  const error = document.getElementById(
    field.getAttribute("aria-describedby") ?? "",
  );
  expect(error?.textContent).toBe(message);
  expect(error?.getAttribute("role")).toBe("alert");
  expect(
    field.compareDocumentPosition(error!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
}

describe("ExerciseForm", () => {
  describe("create form start state (criterion 7)", () => {
    it("pre-selects Load (kg and reps)", () => {
      renderForm();

      expect(
        screen.getByRole<HTMLInputElement>("radio", {
          name: "Load (kg and reps)",
        }).checked,
      ).toBe(true);
      expect(
        screen.getByRole<HTMLInputElement>("radio", { name: "Duration (time)" })
          .checked,
      ).toBe(false);
    });

    it("pre-fills rest 90 and reps 10 and leaves name and load empty", () => {
      renderForm();

      expect({
        name: input("Name").value,
        load: input("Default load (kg)").value,
        reps: input("Default reps").value,
        rest: input("Rest (seconds)").value,
      }).toEqual({ name: "", load: "", reps: "10", rest: "90" });
    });

    it("has a single rest field and no minutes or seconds fields", () => {
      renderForm();

      expect(screen.queryByRole("textbox", { name: "Minutes" })).toBeNull();
      expect(screen.queryByRole("textbox", { name: "Seconds" })).toBeNull();
      expect(screen.getAllByRole("textbox", { name: /rest/i })).toHaveLength(1);
    });

    it("leaves the duration fields empty when Duration is chosen", async () => {
      const { user } = renderForm();

      await user.click(screen.getByRole("radio", { name: "Duration (time)" }));

      expect([input("Minutes").value, input("Seconds").value]).toEqual([
        "",
        "",
      ]);
    });
  });

  it("asks for the numeric keyboard on every numeric field", async () => {
    const { user } = renderForm();
    const modes = {
      load: input("Default load (kg)").getAttribute("inputmode"),
      reps: input("Default reps").getAttribute("inputmode"),
      rest: input("Rest (seconds)").getAttribute("inputmode"),
    };
    await user.click(screen.getByRole("radio", { name: "Duration (time)" }));

    expect({
      ...modes,
      minutes: input("Minutes").getAttribute("inputmode"),
      seconds: input("Seconds").getAttribute("inputmode"),
    }).toEqual({
      load: "decimal",
      reps: "numeric",
      rest: "numeric",
      minutes: "numeric",
      seconds: "numeric",
    });
  });

  it("shows only the selected kind's fields", async () => {
    const { user } = renderForm();

    await user.click(screen.getByRole("radio", { name: "Duration (time)" }));

    expect(
      screen.queryByRole("textbox", { name: "Default load (kg)" }),
    ).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Default reps" })).toBeNull();
    expect(
      screen.getByRole("group", { name: "Default duration" }),
    ).toBeTruthy();
  });

  it("keeps what was typed in the other kind's fields when switching back", async () => {
    const { user } = renderForm();
    await user.type(input("Default load (kg)"), "12.5");

    await user.click(screen.getByRole("radio", { name: "Duration (time)" }));
    await user.type(input("Minutes"), "5");
    await user.click(screen.getByRole("radio", { name: "Load (kg and reps)" }));

    expect(input("Default load (kg)").value).toBe("12.5");
    await user.click(screen.getByRole("radio", { name: "Duration (time)" }));
    expect(input("Minutes").value).toBe("5");
  });

  describe("saving a valid form", () => {
    it("hands the parsed input to onSave", async () => {
      const { user, onSave } = renderForm();
      await user.type(input("Name"), "Bench press");
      await user.type(input("Default load (kg)"), "10");
      await user.click(screen.getByRole("checkbox", { name: "Peito" }));

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledWith({
        name: "Bench press",
        measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
        defaultRestSec: 90,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      });
    });

    it("accepts a decimal comma typed in the load (criterion 8)", async () => {
      const { user, onSave } = renderForm();
      await user.type(input("Name"), "Bench press");
      await user.type(input("Default load (kg)"), "12,5");
      await user.click(screen.getByRole("checkbox", { name: "Peito" }));

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          measurement: { kind: "load", defaultLoadKg: 12.5, defaultReps: 10 },
        }),
      );
    });

    it("saves the name with its whitespace normalised (criterion 10)", async () => {
      const { user, onSave } = renderForm();
      await user.type(input("Name"), "  Bench   press  ");
      await user.type(input("Default load (kg)"), "10");
      await user.click(screen.getByRole("checkbox", { name: "Peito" }));

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Bench press" }),
      );
    });

    it("saves only the selected kind, ignoring invalid text in the other kind's fields", async () => {
      const { user, onSave } = renderForm();
      await user.type(input("Name"), "Running");
      await user.type(input("Default load (kg)"), "abc");
      await user.click(screen.getByRole("radio", { name: "Duration (time)" }));
      await user.type(input("Minutes"), "30");
      await replaceText(user, "Rest (seconds)", "60");
      await user.click(screen.getByRole("checkbox", { name: "Peito" }));

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledWith({
        name: "Running",
        measurement: { kind: "duration", defaultDurationSec: 1800 },
        defaultRestSec: 60,
        muscleGroupIds: [FIXTURE_MUSCLE_GROUP_ID],
      });
    });

    it.each([
      ["load 0", validLoadFormValues({ load: "0" })],
      ["load 500", validLoadFormValues({ load: "500" })],
      ["reps 1", validLoadFormValues({ reps: "1" })],
      ["reps 100", validLoadFormValues({ reps: "100" })],
      [
        "duration 0:01",
        validDurationFormValues({ durationMinutes: "0", durationSeconds: "1" }),
      ],
      [
        "duration 4:00:00",
        validDurationFormValues({
          durationMinutes: "240",
          durationSeconds: "0",
        }),
      ],
      ["rest 0", validLoadFormValues({ rest: "0" })],
      ["rest 1800", validLoadFormValues({ rest: "1800" })],
    ])("saves the boundary value %s (criterion 12)", async (_label, values) => {
      const { user, onSave } = renderForm({ initialValues: values });

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("keeps Save disabled after a successful save so a second tap cannot write again", async () => {
      const { user, onSave } = renderForm({
        initialValues: validLoadFormValues(),
      });

      await user.click(saveButton());
      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(saveButton().getAttribute("aria-disabled")).toBe("true");
    });

    it("calls onSave once for a double tap while the write is still running", async () => {
      const onSave = vi.fn(() => new Promise<ExerciseSaveOutcome>(() => {}));
      const { user } = renderForm({
        initialValues: validLoadFormValues(),
        onSave,
      });

      await user.dblClick(saveButton());

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(saveButton().getAttribute("aria-disabled")).toBe("true");
    });

    it("ignores a second submit that reaches the form before the disabled Save takes effect", () => {
      const onSave = vi.fn(() => new Promise<ExerciseSaveOutcome>(() => {}));
      renderForm({ initialValues: validLoadFormValues(), onSave });
      const form = saveButton().closest("form")!;

      // Submit events sent straight to the form are not stopped by the
      // disabled button, so the second one reaches the handler mid-save.
      fireEvent.submit(form);
      fireEvent.submit(form);

      expect(onSave).toHaveBeenCalledTimes(1);
    });
  });

  describe("visible validation errors (criterion 11)", () => {
    const bench = loadExercise("Bench press");
    // A base name that does not clash with `bench`, so each row has one error.
    const loadRow = (overrides: Partial<ExerciseFormValues>) =>
      validLoadFormValues({ name: "Deadlift", ...overrides });

    it.each<[string, ExerciseFormValues, string, string]>([
      [
        "name empty",
        loadRow({ name: "" }),
        "Name",
        EXERCISE_MESSAGES.nameRequired,
      ],
      [
        "name only spaces",
        loadRow({ name: "    " }),
        "Name",
        EXERCISE_MESSAGES.nameRequired,
      ],
      [
        "name of 61 characters",
        loadRow({ name: "a".repeat(61) }),
        "Name",
        EXERCISE_MESSAGES.nameTooLong,
      ],
      [
        "name BENCH PRESS when Bench press exists",
        loadRow({ name: "BENCH PRESS" }),
        "Name",
        EXERCISE_MESSAGES.nameTaken,
      ],
      [
        "load empty",
        loadRow({ load: "" }),
        "Default load (kg)",
        EXERCISE_MESSAGES.loadRequired,
      ],
      [
        "load abc",
        loadRow({ load: "abc" }),
        "Default load (kg)",
        EXERCISE_MESSAGES.loadNotANumber,
      ],
      [
        "load 1,2.5",
        loadRow({ load: "1,2.5" }),
        "Default load (kg)",
        EXERCISE_MESSAGES.loadNotANumber,
      ],
      [
        "load -1",
        loadRow({ load: "-1" }),
        "Default load (kg)",
        EXERCISE_MESSAGES.loadRange,
      ],
      [
        "load 500.25",
        loadRow({ load: "500.25" }),
        "Default load (kg)",
        EXERCISE_MESSAGES.loadRange,
      ],
      [
        "load 10.1",
        loadRow({ load: "10.1" }),
        "Default load (kg)",
        EXERCISE_MESSAGES.loadStep,
      ],
      [
        "reps empty",
        loadRow({ reps: "" }),
        "Default reps",
        EXERCISE_MESSAGES.repsRequired,
      ],
      [
        "reps 0",
        loadRow({ reps: "0" }),
        "Default reps",
        EXERCISE_MESSAGES.repsRange,
      ],
      [
        "reps 101",
        loadRow({ reps: "101" }),
        "Default reps",
        EXERCISE_MESSAGES.repsRange,
      ],
      [
        "reps 8.5",
        loadRow({ reps: "8.5" }),
        "Default reps",
        EXERCISE_MESSAGES.repsRange,
      ],
      [
        "duration both fields empty",
        validDurationFormValues({ durationMinutes: "", durationSeconds: "" }),
        "Minutes",
        EXERCISE_MESSAGES.durationRequired,
      ],
      [
        "duration 0 min 0 s",
        validDurationFormValues({ durationMinutes: "0", durationSeconds: "0" }),
        "Minutes",
        EXERCISE_MESSAGES.durationRange,
      ],
      [
        "duration 240 min 1 s",
        validDurationFormValues({
          durationMinutes: "240",
          durationSeconds: "1",
        }),
        "Minutes",
        EXERCISE_MESSAGES.durationRange,
      ],
      [
        "duration seconds 60",
        validDurationFormValues({
          durationMinutes: "1",
          durationSeconds: "60",
        }),
        "Seconds",
        EXERCISE_MESSAGES.secondsRange,
      ],
      [
        "duration minutes 1.5",
        validDurationFormValues({
          durationMinutes: "1.5",
          durationSeconds: "0",
        }),
        "Minutes",
        EXERCISE_MESSAGES.wholeMinutesSeconds,
      ],
      [
        "rest empty",
        loadRow({ rest: "" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restRequired,
      ],
      [
        "rest abc",
        loadRow({ rest: "abc" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restNotWhole,
      ],
      [
        "rest 90.5",
        loadRow({ rest: "90.5" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restNotWhole,
      ],
      [
        "rest 1:30",
        loadRow({ rest: "1:30" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restNotWhole,
      ],
      [
        "rest 90s",
        loadRow({ rest: "90s" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restNotWhole,
      ],
      [
        "rest -1",
        loadRow({ rest: "-1" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restRange,
      ],
      [
        "rest 1801",
        loadRow({ rest: "1801" }),
        "Rest (seconds)",
        EXERCISE_MESSAGES.restRange,
      ],
    ])(
      "for %s: saves nothing, shows the message under the field and focuses it",
      async (_label, initialValues, field, message) => {
        const { user, onSave } = renderForm({
          initialValues,
          existing: [bench],
        });

        await user.click(saveButton());

        expect(onSave).not.toHaveBeenCalled();
        expectFieldError(field, message);
        expect(document.activeElement).toBe(input(field));
      },
    );

    it("marks both duration inputs invalid when both are empty", async () => {
      const { user } = renderForm({
        initialValues: validDurationFormValues({
          durationMinutes: "",
          durationSeconds: "",
        }),
      });

      await user.click(saveButton());

      expectFieldError("Minutes", EXERCISE_MESSAGES.durationRequired);
      expectFieldError("Seconds", EXERCISE_MESSAGES.durationRequired);
    });

    it("rejects a pasted 10,000-character name with the length message", async () => {
      const { user, onSave } = renderForm({
        initialValues: validLoadFormValues({ name: "" }),
      });
      await user.click(input("Name"));
      await user.paste("x".repeat(10_000));

      await user.click(saveButton());

      expect(onSave).not.toHaveBeenCalled();
      expectFieldError("Name", EXERCISE_MESSAGES.nameTooLong);
    });

    it("focuses the first invalid field in page order when several are invalid", async () => {
      const { user } = renderForm({
        initialValues: validLoadFormValues({ reps: "0", rest: "-1" }),
      });

      await user.click(saveButton());

      expect(document.activeElement).toBe(input("Default reps"));
      expectFieldError("Rest (seconds)", EXERCISE_MESSAGES.restRange);
    });

    it("clears the errors once the form is fixed and saved", async () => {
      const { user, onSave } = renderForm({
        initialValues: validLoadFormValues({ load: "abc" }),
      });
      await user.click(saveButton());

      await replaceText(user, "Default load (kg)", "10");
      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(
        input("Default load (kg)").getAttribute("aria-invalid"),
      ).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  describe("when the save itself does not go through", () => {
    it("shows the duplicate-name error on Name when the write finds a clash", async () => {
      const { user } = renderForm({
        initialValues: validLoadFormValues(),
        onSave: async () => "duplicate-name",
      });

      await user.click(saveButton());

      expectFieldError("Name", EXERCISE_MESSAGES.nameTaken);
      expect(document.activeElement).toBe(input("Name"));
      expect(saveButton().getAttribute("aria-disabled")).toBeNull();
    });

    it("keeps the form filled and offers a retry when the write fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const onSave = vi.fn(async (): Promise<ExerciseSaveOutcome> => {
        throw quotaError();
      });
      const { user } = renderForm({
        initialValues: validLoadFormValues(),
        onSave,
      });

      await user.click(saveButton());

      expect(screen.getByRole("alert").textContent).toBe(
        "Couldn't save the exercise. Try again.",
      );
      expect(input("Name").value).toBe("Bench press");
      expect(saveButton().getAttribute("aria-disabled")).toBeNull();
    });

    it("logs a failed write with the error's name only", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const { user } = renderForm({
        initialValues: validLoadFormValues(),
        onSave: async () => {
          throw quotaError();
        },
      });

      await user.click(saveButton());

      expect(JSON.parse(String(consoleError.mock.calls[0]?.[0]))).toMatchObject(
        {
          message: "Saving an exercise failed",
          context: { errorName: "QuotaExceededError" },
        },
      );
    });

    it("hides the write-failure message on the next attempt", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const onSave = vi
        .fn<(input: ExerciseInput) => Promise<ExerciseSaveOutcome>>()
        .mockRejectedValueOnce("offline")
        .mockResolvedValueOnce("saved");
      const { user } = renderForm({
        initialValues: validLoadFormValues(),
        onSave,
      });
      await user.click(saveButton());

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  describe("edit mode (criterion 9)", () => {
    it("shows the kind as text with no control to change it", () => {
      renderForm({
        initialValues: validLoadFormValues(),
        fixedKind: "load",
      });

      expect(screen.queryAllByRole("radio")).toHaveLength(0);
      expect(screen.getByText("Load (kg and reps)")).toBeTruthy();
    });

    it("shows the duration fields for a duration-based exercise", () => {
      renderForm({
        initialValues: validDurationFormValues(),
        fixedKind: "duration",
      });

      expect(screen.getByText("Duration (time)")).toBeTruthy();
      expect([input("Minutes").value, input("Seconds").value]).toEqual([
        "30",
        "0",
      ]);
      expect(
        screen.queryByRole("textbox", { name: "Default load (kg)" }),
      ).toBeNull();
    });

    it("saves with the fixed kind even if the values say otherwise", async () => {
      const { user, onSave } = renderForm({
        initialValues: validDurationFormValues({ kind: "load" }),
        fixedKind: "duration",
      });

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          measurement: { kind: "duration", defaultDurationSec: 1800 },
        }),
      );
    });

    it("accepts the exercise's own name with different casing (criterion 13)", async () => {
      const bench = loadExercise("Bench press");
      const { user, onSave } = renderForm({
        initialValues: validLoadFormValues({ name: "Bench Press" }),
        fixedKind: "load",
        existing: [bench],
        currentId: bench.id,
      });

      await user.click(saveButton());

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Bench Press" }),
      );
    });
  });

  describe("accessibility (criterion 21)", () => {
    it("has no detectable violations on the create form", async () => {
      const { container } = renderForm();

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations while showing errors", async () => {
      const { user, container } = renderForm({
        initialValues: validDurationFormValues({
          name: "",
          durationSeconds: "60",
          rest: "",
        }),
      });
      await user.click(saveButton());

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations in edit mode", async () => {
      const { container } = renderForm({
        initialValues: validLoadFormValues(),
        fixedKind: "load",
      });

      expect(await axe(container)).toHaveNoViolations();
    });

    it("uses a native submit button", () => {
      renderForm();

      expect(saveButton().tagName).toBe("BUTTON");
      expect(saveButton().type).toBe("submit");
    });
  });
});

describe("ExerciseForm save icon (ui-icons-actions-lists criterion 2)", () => {
  it("puts the save icon first in Save, keeping its text, name and type", () => {
    renderForm();

    expectLeadingActionIcon(saveButton(), "lucide-save");
    expect(saveButton().textContent).toBe("Save");
    expect(saveButton().type).toBe("submit");
  });

  it("keeps the save icon in currentColor while Save is disabled mid-save (edge case)", async () => {
    const onSave = vi.fn(() => new Promise<ExerciseSaveOutcome>(() => {}));
    const { user } = renderForm({
      initialValues: validLoadFormValues(),
      onSave,
    });

    await user.click(saveButton());

    expect(saveButton().getAttribute("aria-disabled")).toBe("true");
    expectLeadingActionIcon(saveButton(), "lucide-save");
  });
});
