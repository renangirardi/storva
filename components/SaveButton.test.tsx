import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { EXERCISE_MESSAGES } from "@/lib/domain/exercise";
import { WORKOUT_MESSAGES } from "@/lib/domain/workout";
import {
  FIXTURE_CREATED_AT,
  FIXTURE_MUSCLE_GROUP_ID,
  loadExercise,
  validLoadFormValues,
} from "@/testing/exerciseFixtures";
import {
  activateAgain,
  deferred,
  expectAvailable,
  expectBusyWithFocus,
  expectUnavailable,
  twoFrames,
} from "@/testing/heldAction";
import { formItem } from "@/testing/workoutFixtures";
import ExerciseForm, { type ExerciseSaveOutcome } from "./ExerciseForm";
import WorkoutForm, { type WorkoutSaveOutcome } from "./WorkoutForm";

// focus-on-unavailable-controls: `Save` in the exercise and workout forms.
// axe takes seconds when the whole suite shares the machine.
vi.setConfig({ testTimeout: 20000 });

afterEach(() => {
  vi.restoreAllMocks();
});

const SQUAT = loadExercise("Squat");

interface FormCase {
  form: string;
  failed: string;
  nameTaken: string;
  render: (onSave: () => Promise<unknown>) => ReturnType<typeof render>;
  saved: unknown;
  duplicate: unknown;
}

const FORMS: FormCase[] = [
  {
    form: "exercise",
    failed: "Couldn't save the exercise. Try again.",
    nameTaken: EXERCISE_MESSAGES.nameTaken,
    render: (onSave) =>
      render(
        <ExerciseForm
          initialValues={validLoadFormValues()}
          existingExercises={[]}
          muscleGroups={[
            {
              id: FIXTURE_MUSCLE_GROUP_ID,
              name: "Peito",
              createdAt: FIXTURE_CREATED_AT,
              updatedAt: FIXTURE_CREATED_AT,
            },
          ]}
          onSave={onSave as () => Promise<ExerciseSaveOutcome>}
        />,
      ),
    saved: "saved",
    duplicate: "duplicate-name",
  },
  {
    form: "workout",
    failed: "Couldn't save the workout. Try again.",
    nameTaken: WORKOUT_MESSAGES.nameTaken,
    render: (onSave) =>
      render(
        <WorkoutForm
          initialValues={{ name: "Push day", items: [formItem(SQUAT.id)] }}
          exercises={[SQUAT]}
          unreadableIds={new Set()}
          existingWorkouts={[]}
          onSave={onSave as () => Promise<WorkoutSaveOutcome>}
        />,
      ),
    saved: { status: "saved" },
    duplicate: { status: "duplicate-name" },
  },
];

const saveButton = () => screen.getByRole("button", { name: "Save" });
const nameField = () => screen.getByRole("textbox", { name: "Name" });

/** A rendered form whose writes stay pending until the test ends them. */
function held({ render: renderForm }: FormCase) {
  const write = deferred<unknown>();
  const onSave = vi.fn(() => write.promise);
  const user = userEvent.setup();
  const view = renderForm(onSave);
  return { write, onSave, user, ...view };
}

async function pressSave(user: ReturnType<typeof userEvent.setup>) {
  await user.click(saveButton());
  await twoFrames();
}

describe.each(FORMS)("Save in the $form form", (form) => {
  it("keeps focus and is aria-disabled while the write is held (criterion 1)", async () => {
    const { user } = held(form);

    await pressSave(user);

    expectBusyWithFocus(saveButton());
  });

  it("keeps focus, shows the alert and is available again when the write fails (criterion 1)", async () => {
    const { user, write } = held(form);
    await pressSave(user);
    expectBusyWithFocus(saveButton());
    vi.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => write.reject(new Error("Quota exceeded")));
    await twoFrames();

    expect(screen.getByRole("alert").textContent).toBe(form.failed);
    expect(document.activeElement).toBe(saveButton());
    expectAvailable(saveButton());
  });

  it("makes no second write for a click, Enter or Space on Save (criterion 2)", async () => {
    const { user, onSave } = held(form);
    await pressSave(user);
    expectBusyWithFocus(saveButton());

    await activateAgain(user, saveButton());

    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("makes no second write for Enter in the Name field, which keeps focus (criterion 2)", async () => {
    const { user, onSave } = held(form);
    nameField().focus();
    await user.keyboard("{Enter}");
    await twoFrames();
    expectUnavailable(saveButton());

    await user.keyboard("{Enter}");
    await twoFrames();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(nameField());
  });

  it("stays unavailable with focus after a successful save (scope item 2)", async () => {
    const { user, write, onSave } = held(form);
    await pressSave(user);

    await act(async () => write.resolve(form.saved));
    await twoFrames();

    expectBusyWithFocus(saveButton());
    await activateAgain(user, saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("moves focus to the Name field when the held save is refused for it", async () => {
    const { user, write } = held(form);
    await pressSave(user);
    expectBusyWithFocus(saveButton());

    await act(async () => write.resolve(form.duplicate));

    expect(screen.getByRole("alert").textContent).toBe(form.nameTaken);
    expect(document.activeElement).toBe(nameField());
    expectAvailable(saveButton());
  });

  it("passes axe and keeps the same inline style while busy (criterion 6)", async () => {
    const { user, container } = held(form);
    const available = saveButton().getAttribute("style");

    await pressSave(user);

    expectUnavailable(saveButton());
    expect(saveButton().getAttribute("style")).toBe(available);
    expect(await axe(container)).toHaveNoViolations();
  });
});
