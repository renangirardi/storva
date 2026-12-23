import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { Exercise } from "@/lib/domain/exercise";
import {
  createWorkoutFormValues,
  type WorkoutFormValues,
} from "@/lib/domain/validateWorkoutForm";
import { WORKOUT_MESSAGES, type WorkoutInput } from "@/lib/domain/workout";
import {
  durationExercise,
  fixtureId,
  loadExercise,
} from "@/testing/exerciseFixtures";
import { formItem, storedWorkout } from "@/testing/workoutFixtures";
import { expectLeadingActionIcon, expectNoIcon } from "@/testing/actionIcon";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import {
  AVAILABLE_SECONDARY_LOOK,
  inlineLook,
  UNAVAILABLE_SECONDARY_LOOK,
  watchStyleWarnings,
} from "@/testing/buttonLooks";
import WorkoutForm, { type WorkoutSaveOutcome } from "./WorkoutForm";

afterEach(() => {
  vi.restoreAllMocks();
});

const BENCH = loadExercise("Bench press", { loadKg: 12.5 });
const SQUAT = loadExercise("Squat");
const RUNNING = durationExercise("Running");
const LIBRARY: Exercise[] = [BENCH, RUNNING, SQUAT];

interface RenderOptions {
  initialValues?: WorkoutFormValues;
  exercises?: readonly Exercise[];
  existingWorkouts?: { id: string; name: string }[];
  currentId?: string;
  onSave?: (input: WorkoutInput) => Promise<WorkoutSaveOutcome>;
}

function renderForm({
  initialValues = createWorkoutFormValues(),
  exercises = LIBRARY,
  existingWorkouts = [],
  currentId,
  onSave = vi.fn(async () => ({ status: "saved" }) as const),
}: RenderOptions = {}) {
  const user = userEvent.setup();
  const view = render(
    <WorkoutForm
      initialValues={initialValues}
      exercises={exercises}
      existingWorkouts={existingWorkouts}
      currentId={currentId}
      onSave={onSave}
    />,
  );
  return { user, onSave, ...view };
}

function button(name: string | RegExp): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

function setsField(exerciseName: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", {
    name: `Sets for ${exerciseName}`,
  });
}

function exercisesSection() {
  return within(screen.getByRole("region", { name: "Exercises" }));
}

function rowNames(): string[] {
  const list = within(
    screen.getByRole("region", { name: "Exercises" }),
  ).queryByRole("list");
  return list
    ? within(list)
        .getAllByRole("listitem")
        .map((row) => row.querySelector("p")?.textContent ?? "")
    : [];
}

function pickerOption(name: string): HTMLButtonElement {
  return within(screen.getByRole("dialog")).getByRole<HTMLButtonElement>(
    "button",
    { name: new RegExp(`^${name}`) },
  );
}

function withItems(...exercises: Exercise[]): WorkoutFormValues {
  return {
    name: "Push day",
    items: exercises.map((exercise) => formItem(exercise.id)),
  };
}

describe("WorkoutForm", () => {
  describe("exercise picker (criterion 6)", () => {
    it("adds Bench press, Squat and Running in tap order without closing", async () => {
      const { user } = renderForm();

      await user.click(button("Add exercise"));
      await user.click(pickerOption("Bench press"));
      await user.click(pickerOption("Squat"));
      await user.click(pickerOption("Running"));

      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(rowNames()).toEqual(["1. Bench press", "2. Squat", "3. Running"]);
    });

    it("marks a just-added exercise Added and unavailable", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.click(pickerOption("Bench press"));

      const option = pickerOption("Bench press");
      expect(option.getAttribute("aria-disabled")).toBe("true");
      expect(option.textContent).toContain("Added");
    });

    it("adds an exercise once for a double tap", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.dblClick(pickerOption("Bench press"));

      expect(rowNames()).toEqual(["1. Bench press"]);
    });

    it("filters to Squat for SQU", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.type(
        within(screen.getByRole("dialog")).getByRole("textbox", {
          name: "Filter exercises",
        }),
        "SQU",
      );

      const options = within(screen.getByRole("dialog"))
        .getAllByRole("button")
        .map((b) => b.textContent);
      expect(options).toEqual([expect.stringMatching(/^Squat/), "Done"]);
    });

    it("says no exercises match a filter with no results", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.type(
        screen.getByRole("textbox", { name: "Filter exercises" }),
        "zzz",
      );

      expect(
        within(screen.getByRole("dialog")).getByRole("status").textContent,
      ).toBe('No exercises match "zzz".');
    });

    it("closes on Done and returns focus to Add exercise", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.click(button("Done"));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(button("Add exercise"));
    });

    it("closes on Escape and returns focus to Add exercise", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      fireEvent(
        screen.getByRole("dialog"),
        new Event("cancel", { cancelable: true }),
      );

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(button("Add exercise"));
    });

    it("clears the filter each time it opens", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));
      await user.type(
        screen.getByRole("textbox", { name: "Filter exercises" }),
        "squ",
      );
      await user.click(button("Done"));

      await user.click(button("Add exercise"));

      expect(
        screen.getByRole<HTMLInputElement>("textbox", {
          name: "Filter exercises",
        }).value,
      ).toBe("");
    });
  });

  describe("reordering (criterion 7)", () => {
    it("moves C up, keeps focus on Move C up and announces the position", async () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      const c = loadExercise("C");
      const { user } = renderForm({
        exercises: [a, b, c],
        initialValues: withItems(a, b, c),
      });

      await user.click(button("Move up, C"));

      expect(rowNames()).toEqual(["1. A", "2. C", "3. B"]);
      await waitFor(() =>
        expect(document.activeElement).toBe(button("Move up, C")),
      );
      expect(screen.getByText("C moved to position 2 of 3.")).toBeTruthy();
    });

    it("makes Move up unavailable on the first row and Move down on the last", () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      renderForm({ exercises: [a, b], initialValues: withItems(a, b) });

      expect(button("Move up, A").getAttribute("aria-disabled")).toBe("true");
      expect(button("Move down, B").getAttribute("aria-disabled")).toBe("true");
      expect(button("Move down, A").getAttribute("aria-disabled")).toBeNull();
    });

    it("does nothing when an unavailable move is tapped", async () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      const { user } = renderForm({
        exercises: [a, b],
        initialValues: withItems(a, b),
      });

      await user.click(button("Move up, A"));

      expect(rowNames()).toEqual(["1. A", "2. B"]);
    });

    it("saves the new order with each item's id and Sets kept", async () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      const initialValues = {
        name: "Push day",
        items: [formItem(a.id, "4"), formItem(b.id, "6")],
      };
      const { user, onSave } = renderForm({ exercises: [a, b], initialValues });

      await user.click(button("Move up, B"));
      await user.click(button("Save"));

      expect(onSave).toHaveBeenCalledWith({
        name: "Push day",
        items: [
          { id: initialValues.items[1].id, exerciseId: b.id, plannedSets: 6 },
          { id: initialValues.items[0].id, exerciseId: a.id, plannedSets: 4 },
        ],
      });
    });
  });

  describe("removing (criterion 8)", () => {
    it("removes B and saves A, C with their original ids", async () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      const c = loadExercise("C");
      const initialValues = withItems(a, b, c);
      const { user, onSave } = renderForm({
        exercises: [a, b, c],
        initialValues,
      });

      await user.click(button("Remove B"));
      await user.click(button("Save"));

      expect(onSave).toHaveBeenCalledWith({
        name: "Push day",
        items: [
          { id: initialValues.items[0].id, exerciseId: a.id, plannedSets: 3 },
          { id: initialValues.items[2].id, exerciseId: c.id, plannedSets: 3 },
        ],
      });
    });

    it("moves focus to the next row's Remove", async () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      const { user } = renderForm({
        exercises: [a, b],
        initialValues: withItems(a, b),
      });

      await user.click(button("Remove A"));

      expect(document.activeElement).toBe(button("Remove B"));
    });

    it("moves focus to the previous row's Remove after removing the last row", async () => {
      const a = loadExercise("A");
      const b = loadExercise("B");
      const { user } = renderForm({
        exercises: [a, b],
        initialValues: withItems(a, b),
      });

      await user.click(button("Remove B"));

      expect(document.activeElement).toBe(button("Remove A"));
    });

    it("moves focus to Add exercise and shows the empty text after removing the only row", async () => {
      const a = loadExercise("A");
      const { user } = renderForm({
        exercises: [a],
        initialValues: withItems(a),
      });

      await user.click(button("Remove A"));

      expect(document.activeElement).toBe(button("Add exercise"));
      expect(screen.getByText("No exercises added yet.")).toBeTruthy();
    });
  });

  describe("Sets stepper (criterion 10)", () => {
    it("starts a newly added exercise at 3", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.click(pickerOption("Bench press"));

      expect(setsField("Bench press").value).toBe("3");
    });

    it("shows 5 after tapping + twice", async () => {
      const { user } = renderForm({ initialValues: withItems(BENCH) });

      await user.click(button("More sets for Bench press"));
      await user.click(button("More sets for Bench press"));

      expect(setsField("Bench press").value).toBe("5");
    });

    it("goes from 2 to 1 with − and makes − unavailable, keeping focus", async () => {
      const { user } = renderForm({
        initialValues: { name: "Legs", items: [formItem(BENCH.id, "2")] },
      });

      await user.click(button("Fewer sets for Bench press"));

      expect(setsField("Bench press").value).toBe("1");
      expect(
        button("Fewer sets for Bench press").getAttribute("aria-disabled"),
      ).toBe("true");
      expect(document.activeElement).toBe(button("Fewer sets for Bench press"));
    });

    it("makes + unavailable at 20", () => {
      renderForm({
        initialValues: { name: "Legs", items: [formItem(BENCH.id, "20")] },
      });

      expect(
        button("More sets for Bench press").getAttribute("aria-disabled"),
      ).toBe("true");
    });

    it("steps 25 down to 19", async () => {
      const { user } = renderForm({
        initialValues: { name: "Legs", items: [formItem(BENCH.id, "25")] },
      });

      await user.click(button("Fewer sets for Bench press"));

      expect(setsField("Bench press").value).toBe("19");
    });

    it("saves a typed 12 for that item only", async () => {
      const { user, onSave } = renderForm({
        initialValues: withItems(BENCH, SQUAT),
      });

      await user.clear(setsField("Bench press"));
      await user.type(setsField("Bench press"), "12");
      await user.click(button("Save"));

      const input = vi.mocked(onSave).mock.calls[0][0];
      expect(input.items.map((item) => item.plannedSets)).toEqual([12, 3]);
    });
  });

  describe("rows", () => {
    it("show each exercise's stored defaults and no load, reps, duration or rest field (criterion 10a)", () => {
      renderForm({ initialValues: withItems(BENCH, RUNNING) });

      expect(
        exercisesSection().getByText("12.5 kg x 10 reps · rest 90s"),
      ).toBeTruthy();
      expect(exercisesSection().getByText("30:00 · rest 60s")).toBeTruthy();
      expect(
        screen
          .getAllByRole<HTMLInputElement>("textbox")
          .map((field) => field.labels?.[0]?.textContent),
      ).toEqual(["Name", "Sets for Bench press", "Sets for Running"]);
    });

    it("follows changed exercise defaults (criterion 10a)", () => {
      const { rerender } = renderForm({ initialValues: withItems(BENCH) });
      const heavier = {
        ...BENCH,
        measurement: {
          kind: "load" as const,
          defaultLoadKg: 20,
          defaultReps: 8,
        },
      };

      rerender(
        <WorkoutForm
          initialValues={withItems(BENCH)}
          exercises={[heavier]}
          existingWorkouts={[]}
          onSave={vi.fn()}
        />,
      );

      expect(
        exercisesSection().getByText("20 kg x 8 reps · rest 90s"),
      ).toBeTruthy();
    });

    it("show Missing exercise with its stepper and buttons for a deleted exercise (criterion 20)", () => {
      renderForm({
        initialValues: {
          name: "Legs",
          items: [formItem(fixtureId(), "5")],
        },
      });

      expect(rowNames()).toEqual(["1. Missing exercise"]);
      expect(setsField("Missing exercise").value).toBe("5");
      expect(button("Remove Missing exercise")).toBeTruthy();
    });
  });

  describe("validation (criterion 12)", () => {
    async function save(user: ReturnType<typeof userEvent.setup>) {
      await user.click(button("Save"));
    }

    it.each([
      ["", WORKOUT_MESSAGES.nameRequired],
      ["   ", WORKOUT_MESSAGES.nameRequired],
      ["x".repeat(61), WORKOUT_MESSAGES.nameTooLong],
      ["PUSH DAY", WORKOUT_MESSAGES.nameTaken],
    ])(
      "refuses name %j with its message and focuses Name",
      async (name, message) => {
        const { user, onSave } = renderForm({
          initialValues: { ...withItems(BENCH), name },
          existingWorkouts: [{ id: fixtureId(), name: "Push day" }],
        });

        await save(user);

        const field = screen.getByRole("textbox", { name: "Name" });
        expect(screen.getByRole("alert").textContent).toBe(message);
        expect(field.getAttribute("aria-invalid")).toBe("true");
        expect(document.activeElement).toBe(field);
        expect(onSave).not.toHaveBeenCalled();
      },
    );

    it("asks for at least one exercise and focuses Add exercise", async () => {
      const { user, onSave } = renderForm({
        initialValues: { name: "Legs", items: [] },
      });

      await save(user);

      expect(screen.getByRole("alert").textContent).toBe(
        WORKOUT_MESSAGES.itemsRequired,
      );
      expect(document.activeElement).toBe(button("Add exercise"));
      expect(onSave).not.toHaveBeenCalled();
    });

    it("refuses a missing exercise and focuses its Remove", async () => {
      const missing = formItem(fixtureId());
      const { user, onSave } = renderForm({
        initialValues: { name: "Legs", items: [formItem(BENCH.id), missing] },
      });

      await save(user);

      expect(screen.getByRole("alert").textContent).toBe(
        WORKOUT_MESSAGES.missingExercises,
      );
      expect(document.activeElement).toBe(button("Remove Missing exercise"));
      expect(onSave).not.toHaveBeenCalled();
    });

    it.each([
      ["", WORKOUT_MESSAGES.setsRequired],
      ["0", WORKOUT_MESSAGES.setsRange],
      ["21", WORKOUT_MESSAGES.setsRange],
      ["2.5", WORKOUT_MESSAGES.setsRange],
      ["abc", WORKOUT_MESSAGES.setsRange],
    ])(
      "refuses Sets %j below its row and focuses that field",
      async (text, message) => {
        const { user, onSave } = renderForm({
          initialValues: { name: "Legs", items: [formItem(BENCH.id, text)] },
        });

        await save(user);

        const field = setsField("Bench press");
        const errorId = field.getAttribute("aria-describedby");
        expect(errorId && document.getElementById(errorId)?.textContent).toBe(
          message,
        );
        expect(field.getAttribute("aria-invalid")).toBe("true");
        expect(document.activeElement).toBe(field);
        expect(onSave).not.toHaveBeenCalled();
      },
    );

    it("shows a message under each invalid row and focuses the first", async () => {
      const { user } = renderForm({
        initialValues: {
          name: "Legs",
          items: [formItem(BENCH.id, "abc"), formItem(SQUAT.id, "")],
        },
      });

      await save(user);

      expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
        WORKOUT_MESSAGES.setsRange,
        WORKOUT_MESSAGES.setsRequired,
      ]);
      expect(document.activeElement).toBe(setsField("Bench press"));
    });

    it("keeps a row's message with it when the row moves", async () => {
      const { user } = renderForm({
        initialValues: {
          name: "Legs",
          items: [formItem(BENCH.id, "abc"), formItem(SQUAT.id)],
        },
      });
      await save(user);

      await user.click(button("Move down, Bench press"));

      expect(setsField("Bench press").getAttribute("aria-invalid")).toBe(
        "true",
      );
      expect(setsField("Squat").getAttribute("aria-invalid")).toBeNull();
    });

    it("drops a row's message when the row is removed", async () => {
      const { user } = renderForm({
        initialValues: {
          name: "Legs",
          items: [formItem(BENCH.id, "abc"), formItem(SQUAT.id)],
        },
      });
      await save(user);

      await user.click(button("Remove Bench press"));

      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("shows the duplicate message when the repository finds a clash", async () => {
      const { user } = renderForm({
        initialValues: withItems(BENCH),
        onSave: vi.fn(async () => ({ status: "duplicate-name" }) as const),
      });

      await save(user);

      expect(await screen.findByRole("alert")).toBeTruthy();
      expect(screen.getByRole("alert").textContent).toBe(
        WORKOUT_MESSAGES.nameTaken,
      );
    });

    it("shows the missing message when the repository finds an exercise gone", async () => {
      const values = withItems(BENCH, SQUAT);
      const { user } = renderForm({
        initialValues: values,
        onSave: vi.fn(
          async () =>
            ({ status: "missing-exercises", exerciseIds: [SQUAT.id] }) as const,
        ),
      });

      await save(user);

      await waitFor(() =>
        expect(screen.getByRole("alert").textContent).toBe(
          WORKOUT_MESSAGES.missingExercises,
        ),
      );
      expect(document.activeElement).toBe(button("Remove Squat"));
    });
  });

  describe("limit (criterion 14)", () => {
    it("makes Add exercise unavailable with the hint at 30 exercises", async () => {
      const exercises = Array.from({ length: 30 }, (_, i) =>
        loadExercise(`E${i}`),
      );
      const { user } = renderForm({
        exercises,
        initialValues: withItems(...exercises),
      });

      const add = button("Add exercise");
      expect(add.getAttribute("aria-disabled")).toBe("true");
      expect(screen.getByText(WORKOUT_MESSAGES.itemsTooMany)).toBeTruthy();

      await user.click(add);
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("saves the normalised name and calls onSave once for a double tap", async () => {
    let resolveSave: (outcome: WorkoutSaveOutcome) => void = () => {};
    const onSave = vi.fn(
      () =>
        new Promise<WorkoutSaveOutcome>((resolve) => (resolveSave = resolve)),
    );
    const { user } = renderForm({
      initialValues: { ...withItems(BENCH), name: "  Push   day  " },
      onSave,
    });

    await user.dblClick(button("Save"));
    resolveSave({ status: "saved" });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]).toEqual([
      expect.objectContaining({ name: "Push day" }),
    ]);
  });

  it("keeps the form and shows a message when the write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user } = renderForm({
      initialValues: withItems(BENCH),
      onSave: vi.fn(async () => {
        throw Object.assign(new Error("Quota"), { name: "QuotaExceededError" });
      }),
    });

    await user.click(button("Save"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the workout. Try again.",
    );
    expect(rowNames()).toEqual(["1. Bench press"]);
    expect(button("Save").disabled).toBe(false);
  });

  it("opens an edit with the stored name and items in order", () => {
    const workout = storedWorkout("Push day", [SQUAT.id, BENCH.id], {
      plannedSets: [4, 5],
    });

    renderForm({
      initialValues: {
        name: workout.name,
        items: workout.items.map((i) => ({
          ...i,
          plannedSets: String(i.plannedSets),
        })),
      },
    });

    expect(rowNames()).toEqual(["1. Squat", "2. Bench press"]);
    expect(setsField("Squat").value).toBe("4");
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container } = renderForm({
      initialValues: withItems(BENCH, SQUAT),
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable accessibility violations with errors and the picker open (criterion 23)", async () => {
    const { user, container } = renderForm({
      initialValues: { name: "", items: [formItem(BENCH.id, "abc")] },
    });
    await user.click(button("Save"));
    await user.click(button("Add exercise"));

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("WorkoutForm focus, limits and edge cases", () => {
  function abc() {
    const a = loadExercise("A");
    const b = loadExercise("B");
    const c = loadExercise("C");
    return { a, b, c, exercises: [a, b, c] };
  }

  function numberedLibrary(count: number): Exercise[] {
    return Array.from({ length: count }, (_, i) =>
      loadExercise(`E${String(i).padStart(2, "0")}`),
    );
  }

  describe("moving keeps focus where repeated taps work (criterion 7)", () => {
    it("keeps focus on Move C up after it reaches the top, where it becomes unavailable", async () => {
      const { a, b, c, exercises } = abc();
      const { user } = renderForm({
        exercises,
        initialValues: withItems(a, b, c),
      });

      await user.click(button("Move up, C"));
      await user.click(button("Move up, C"));

      expect(rowNames()).toEqual(["1. C", "2. A", "3. B"]);
      await waitFor(() =>
        expect(document.activeElement).toBe(button("Move up, C")),
      );
      expect(button("Move up, C").getAttribute("aria-disabled")).toBe("true");
      expect(screen.getByText("C moved to position 1 of 3.")).toBeTruthy();
    });

    it("ignores a further tap on Move up once the row is first", async () => {
      const { a, b, exercises } = abc();
      const { user } = renderForm({
        exercises,
        initialValues: withItems(a, b),
      });
      await user.click(button("Move up, B"));

      await user.click(button("Move up, B"));

      expect(rowNames()).toEqual(["1. B", "2. A"]);
    });

    it("keeps focus on Move A down and announces the new position", async () => {
      const { a, b, c, exercises } = abc();
      const { user } = renderForm({
        exercises,
        initialValues: withItems(a, b, c),
      });

      await user.click(button("Move down, A"));

      expect(rowNames()).toEqual(["1. B", "2. A", "3. C"]);
      await waitFor(() =>
        expect(document.activeElement).toBe(button("Move down, A")),
      );
      expect(screen.getByText("A moved to position 2 of 3.")).toBeTruthy();
    });

    it("moves two places for a double tap on Move up", async () => {
      const { a, b, c, exercises } = abc();
      const { user } = renderForm({
        exercises,
        initialValues: withItems(a, b, c),
      });

      await user.dblClick(button("Move up, C"));

      expect(rowNames()).toEqual(["1. C", "2. A", "3. B"]);
    });

    it("announces the move in a status (polite live) region", async () => {
      const { a, b, exercises } = abc();
      const { user } = renderForm({
        exercises,
        initialValues: withItems(a, b),
      });

      await user.click(button("Move up, B"));

      expect(
        screen.getAllByRole("status").map((status) => status.textContent),
      ).toContain("B moved to position 1 of 2.");
    });

    it("makes both moves unavailable for the only row", () => {
      const { a, exercises } = abc();
      renderForm({ exercises, initialValues: withItems(a) });

      expect(button("Move up, A").getAttribute("aria-disabled")).toBe("true");
      expect(button("Move down, A").getAttribute("aria-disabled")).toBe("true");
    });
  });

  describe("the 30-exercise hint, picker closed versus open (criterion 14)", () => {
    function hintsInDocument(): HTMLElement[] {
      return Array.from(document.querySelectorAll<HTMLElement>("p")).filter(
        (p) => p.textContent === WORKOUT_MESSAGES.itemsTooMany,
      );
    }

    async function renderAtLimit() {
      const library = numberedLibrary(31);
      return renderForm({
        exercises: library,
        initialValues: withItems(...library.slice(0, 30)),
      });
    }

    it("shows the hint once, under Add exercise, while the picker is closed", async () => {
      await renderAtLimit();

      const hints = hintsInDocument();
      expect(hints).toHaveLength(1);
      expect(
        screen.getByRole("dialog", { hidden: true }).contains(hints[0]),
      ).toBe(false);
    });

    it("adds exactly one hint inside the open picker, with ids that do not clash", async () => {
      const { user } = await renderAtLimit();
      // Opening is refused at the limit, so reach 30 from inside the picker.
      await user.click(button("Remove E29"));
      await user.click(button("Add exercise"));
      await user.click(pickerOption("E30"));

      const dialog = screen.getByRole("dialog");
      const hints = hintsInDocument();
      expect(hints.filter((hint) => dialog.contains(hint))).toHaveLength(1);
      expect(hints.filter((hint) => !dialog.contains(hint))).toHaveLength(1);
      expect(new Set(hints.map((hint) => hint.id)).size).toBe(2);
      expect(pickerOption("E29").getAttribute("aria-describedby")).toBe(
        hints.find((hint) => dialog.contains(hint))?.id,
      );
    });

    it("removes the picker's hint again when the picker closes", async () => {
      const { user } = await renderAtLimit();
      await user.click(button("Remove E29"));
      await user.click(button("Add exercise"));
      await user.click(pickerOption("E30"));

      await user.click(button("Done"));

      expect(hintsInDocument()).toHaveLength(1);
    });
  });

  describe("label in name (WCAG 2.5.3, criterion 7)", () => {
    /** Every row button with its visible text and computed accessible name. */
    function rowButtonNames(): { visible: string; name: string }[] {
      const found: { visible: string; name: string }[] = [];
      within(screen.getByRole("region", { name: "Exercises" })).queryAllByRole(
        "button",
        {
          // Testing Library computes the real accessible name and passes it here.
          name: (name, element) => {
            found.push({ visible: element.textContent ?? "", name });
            return true;
          },
        },
      );
      return found;
    }

    it("gives every icon-only Move button an accessible name and no visible text", () => {
      const missing = formItem(fixtureId());
      renderForm({
        initialValues: {
          name: "Legs",
          items: [formItem(BENCH.id), missing, formItem(SQUAT.id)],
        },
      });

      const moves = rowButtonNames().filter(({ name }) =>
        name.startsWith("Move"),
      );

      expect(moves.map(({ visible }) => visible)).toEqual([
        "",
        "",
        "",
        "",
        "",
        "",
      ]);
      expect(moves.map(({ name }) => name)).toEqual([
        "Move up, Bench press",
        "Move down, Bench press",
        "Move up, Missing exercise",
        "Move down, Missing exercise",
        "Move up, Squat",
        "Move down, Squat",
      ]);
    });

    it("updates a Move button's name when the exercise is renamed", () => {
      const { rerender } = renderForm({ initialValues: withItems(BENCH) });

      rerender(
        <WorkoutForm
          initialValues={withItems(BENCH)}
          exercises={[{ ...BENCH, name: "Incline press" }]}
          existingWorkouts={[]}
          onSave={vi.fn()}
        />,
      );

      expect(button("Move up, Incline press")).toBeTruthy();
    });
  });

  describe("Sets stepper taps (criterion 10, Edge cases)", () => {
    it("changes the value by 2 for a double tap on +", async () => {
      const { user } = renderForm({ initialValues: withItems(BENCH) });

      await user.dblClick(button("More sets for Bench press"));

      expect(setsField("Bench press").value).toBe("5");
    });

    it("never passes 20 for a double tap on + from 19, and keeps focus on +", async () => {
      const { user } = renderForm({
        initialValues: { name: "Legs", items: [formItem(BENCH.id, "19")] },
      });

      await user.dblClick(button("More sets for Bench press"));

      expect(setsField("Bench press").value).toBe("20");
      expect(
        button("More sets for Bench press").getAttribute("aria-disabled"),
      ).toBe("true");
      expect(document.activeElement).toBe(button("More sets for Bench press"));
    });

    it("clamps a typed 25 to 20 on +, keeping focus on the now-unavailable +", async () => {
      const { user } = renderForm({ initialValues: withItems(BENCH) });
      await user.clear(setsField("Bench press"));
      await user.type(setsField("Bench press"), "25");

      await user.click(button("More sets for Bench press"));

      expect(setsField("Bench press").value).toBe("20");
      expect(
        button("More sets for Bench press").getAttribute("aria-disabled"),
      ).toBe("true");
      expect(document.activeElement).toBe(button("More sets for Bench press"));
    });

    it("clamps a typed 0 to 1 on −, keeping focus on the now-unavailable −", async () => {
      const { user } = renderForm({ initialValues: withItems(BENCH) });
      await user.clear(setsField("Bench press"));
      await user.type(setsField("Bench press"), "0");

      await user.click(button("Fewer sets for Bench press"));

      expect(setsField("Bench press").value).toBe("1");
      expect(
        button("Fewer sets for Bench press").getAttribute("aria-disabled"),
      ).toBe("true");
      expect(document.activeElement).toBe(button("Fewer sets for Bench press"));
    });

    it("replaces a typed abc with 4 on +, which then saves", async () => {
      const { user, onSave } = renderForm({
        initialValues: { name: "Legs", items: [formItem(BENCH.id, "abc")] },
      });

      await user.click(button("More sets for Bench press"));
      await user.click(button("Save"));

      expect(vi.mocked(onSave).mock.calls[0][0].items[0].plannedSets).toBe(4);
    });

    it("leaves a typed  04  as typed and saves it as 4", async () => {
      const { user, onSave } = renderForm({ initialValues: withItems(BENCH) });

      await user.clear(setsField("Bench press"));
      await user.type(setsField("Bench press"), " 04 ");

      expect(setsField("Bench press").value).toBe(" 04 ");
      await user.click(button("Save"));
      expect(vi.mocked(onSave).mock.calls[0][0].items[0].plannedSets).toBe(4);
    });
  });

  describe("exercise picker states (criteria 6 and 14)", () => {
    it("disables every not-yet-added exercise once the 30th is added, without marking it Added", async () => {
      const library = numberedLibrary(31);
      const { user } = renderForm({
        exercises: library,
        initialValues: withItems(...library.slice(0, 29)),
      });
      await user.click(button("Add exercise"));

      await user.click(pickerOption("E29"));

      const last = pickerOption("E30");
      expect(last.getAttribute("aria-disabled")).toBe("true");
      expect(last.textContent).not.toContain("Added");
      expect(pickerOption("E29").textContent).toContain("Added");
      await user.click(last);
      expect(rowNames()).toHaveLength(30);
    });

    it("returns focus to the unavailable Add exercise when closed at the limit, with the hint linked", async () => {
      const library = numberedLibrary(30);
      const { user } = renderForm({
        exercises: library,
        initialValues: withItems(...library.slice(0, 29)),
      });
      await user.click(button("Add exercise"));
      await user.click(pickerOption("E29"));

      await user.click(button("Done"));

      const add = button("Add exercise");
      expect(document.activeElement).toBe(add);
      expect(add.getAttribute("aria-disabled")).toBe("true");
      expect(
        document.getElementById(add.getAttribute("aria-describedby") ?? "")
          ?.textContent,
      ).toBe(WORKOUT_MESSAGES.itemsTooMany);
    });

    it("marks every exercise Added when all are in the workout, and still opens and closes", async () => {
      const { user } = renderForm({
        initialValues: withItems(BENCH, RUNNING, SQUAT),
      });

      await user.click(button("Add exercise"));
      const options = ["Bench press", "Running", "Squat"].map(pickerOption);
      await user.click(button("Done"));

      for (const option of options) {
        expect(option.getAttribute("aria-disabled")).toBe("true");
        expect(option.textContent).toContain("Added");
      }
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("keeps focus on a picker row after adding it", async () => {
      const { user } = renderForm();
      await user.click(button("Add exercise"));

      await user.click(pickerOption("Bench press"));

      expect(document.activeElement).toBe(pickerOption("Bench press"));
    });
  });

  describe("errors (criterion 12, Edge cases)", () => {
    it("links the name error to the Name field", async () => {
      const { user } = renderForm({
        initialValues: { ...withItems(BENCH), name: "" },
      });

      await user.click(button("Save"));

      const field = screen.getByRole("textbox", { name: "Name" });
      expect(
        document.getElementById(field.getAttribute("aria-describedby") ?? "")
          ?.textContent,
      ).toBe(WORKOUT_MESSAGES.nameRequired);
    });

    it("links the Exercises error to Add exercise", async () => {
      const { user } = renderForm({
        initialValues: { name: "Legs", items: [] },
      });

      await user.click(button("Save"));

      expect(
        document.getElementById(
          button("Add exercise").getAttribute("aria-describedby") ?? "",
        )?.textContent,
      ).toBe(WORKOUT_MESSAGES.itemsRequired);
    });

    it("keeps every row's message until the next Save, then shows only what is still wrong", async () => {
      const { user } = renderForm({
        initialValues: {
          name: "Legs",
          items: [formItem(BENCH.id, "abc"), formItem(SQUAT.id, "")],
        },
      });
      await user.click(button("Save"));

      await user.clear(setsField("Bench press"));
      await user.type(setsField("Bench press"), "4");

      expect(screen.getAllByRole("alert")).toHaveLength(2);
      await user.click(button("Save"));
      expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
        WORKOUT_MESSAGES.setsRequired,
      ]);
      expect(setsField("Bench press").getAttribute("aria-invalid")).toBeNull();
      expect(document.activeElement).toBe(setsField("Squat"));
    });

    it("refuses Save after every row is removed", async () => {
      const { user, onSave } = renderForm({ initialValues: withItems(BENCH) });

      await user.click(button("Remove Bench press"));
      await user.click(button("Save"));

      expect(screen.getByRole("alert").textContent).toBe(
        WORKOUT_MESSAGES.itemsRequired,
      );
      expect(onSave).not.toHaveBeenCalled();
    });

    it("saves once the missing row is removed (criterion 20)", async () => {
      const missing = formItem(fixtureId(), "5");
      const kept = formItem(BENCH.id, "4");
      const { user, onSave } = renderForm({
        initialValues: { name: "Legs", items: [missing, kept] },
      });
      await user.click(button("Save"));

      await user.click(button("Remove Missing exercise"));
      await user.click(button("Save"));

      expect(onSave).toHaveBeenCalledWith({
        name: "Legs",
        items: [{ id: kept.id, exerciseId: BENCH.id, plannedSets: 4 }],
      });
    });
  });

  it("ignores a second submit that reaches the form before the disabled Save takes effect", () => {
    const onSave = vi.fn(() => new Promise<WorkoutSaveOutcome>(() => {}));
    renderForm({ initialValues: withItems(BENCH), onSave });
    const form = button("Save").closest("form")!;

    // Submit events sent straight to the form are not stopped by the
    // disabled button, so the second one reaches the handler mid-save.
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe("WorkoutForm action icons (ui-icons-actions-lists criterion 2)", () => {
  it("puts the add icon first in Add exercise, keeping its text and name", () => {
    renderForm();

    expectLeadingActionIcon(button("Add exercise"), "lucide-plus");
    expect(button("Add exercise").textContent).toBe("Add exercise");
  });

  it("puts the save icon first in Save, keeping its text, name and type", () => {
    renderForm();

    expectLeadingActionIcon(button("Save"), "lucide-save");
    expect(button("Save").textContent).toBe("Save");
    expect(button("Save").type).toBe("submit");
  });

  it("keeps Add exercise's icon in currentColor, so it takes the muted colour, when the workout is full (edge case)", () => {
    const exercises = Array.from({ length: 30 }, (_, i) =>
      loadExercise(`E${i}`),
    );
    renderForm({ exercises, initialValues: withItems(...exercises) });

    const add = button("Add exercise");
    expect(add.getAttribute("aria-disabled")).toBe("true");
    expectLeadingActionIcon(add, "lucide-plus");
    expect(add.style.color).toBe(toRgb(colors.textMuted));
  });

  it("keeps the save icon in currentColor while Save is disabled mid-save (edge case)", async () => {
    const { user } = renderForm({
      initialValues: withItems(BENCH),
      onSave: vi.fn(() => new Promise<WorkoutSaveOutcome>(() => {})),
    });
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Push day");

    await user.click(button("Save"));

    expect(button("Save").disabled).toBe(true);
    expectLeadingActionIcon(button("Save"), "lucide-save");
  });

  it("gives the out-of-scope row buttons no icon (Sets − and +)", () => {
    renderForm({ initialValues: withItems(BENCH, SQUAT) });

    for (const name of [
      "Fewer sets for Bench press",
      "More sets for Bench press",
    ]) {
      expectNoIcon(button(name));
    }
  });
});

describe("WorkoutForm Add exercise outline after the limit (secondary-button-border-longhands)", () => {
  function renderWithItems(count: number) {
    const library = Array.from({ length: 30 }, (_, i) =>
      loadExercise(`E${String(i).padStart(2, "0")}`),
    );
    return renderForm({
      exercises: library,
      initialValues: withItems(...library.slice(0, count)),
    });
  }

  it("restores Add exercise's borderStrong outline after the 30th item is added and one removed (criterion 3)", async () => {
    const { user } = renderWithItems(29);
    const add = button("Add exercise");
    const first = inlineLook(add);
    expect(first).toEqual(AVAILABLE_SECONDARY_LOOK);
    const styleWarnings = watchStyleWarnings();

    await user.click(add);
    await user.click(pickerOption("E29"));
    await user.click(button("Done"));
    expect(inlineLook(add)).toEqual(UNAVAILABLE_SECONDARY_LOOK);
    await user.click(button("Remove E29"));

    expect(button("Add exercise")).toBe(add);
    expect.soft(inlineLook(add)).toEqual(first);
    expect.soft(styleWarnings()).toEqual([]);
  });

  it("shows the borderStrong outline once a form opened with 30 items has one removed (edge case)", async () => {
    const { user } = renderWithItems(30);
    const add = button("Add exercise");
    expect(inlineLook(add)).toEqual(UNAVAILABLE_SECONDARY_LOOK);
    const styleWarnings = watchStyleWarnings();

    await user.click(button("Remove E29"));

    expect.soft(inlineLook(add)).toEqual(AVAILABLE_SECONDARY_LOOK);
    expect.soft(styleWarnings()).toEqual([]);
  });
});
