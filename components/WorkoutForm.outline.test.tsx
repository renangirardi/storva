import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AVAILABLE_SECONDARY_LOOK,
  inlineLook,
  UNAVAILABLE_SECONDARY_LOOK,
  watchStyleWarnings,
} from "@/testing/buttonLooks";
import { loadExercise } from "@/testing/exerciseFixtures";
import { formItem } from "@/testing/workoutFixtures";
import WorkoutForm from "./WorkoutForm";

// secondary-button-border-longhands, criterion 3 and its 30-item edge case.

afterEach(() => {
  vi.restoreAllMocks();
});

const LIBRARY = Array.from({ length: 30 }, (_, i) =>
  loadExercise(`E${String(i).padStart(2, "0")}`),
);

function renderWithItems(count: number) {
  const user = userEvent.setup();
  render(
    <WorkoutForm
      initialValues={{
        name: "Push day",
        items: LIBRARY.slice(0, count).map((e) => formItem(e.id)),
      }}
      exercises={LIBRARY}
      unreadableIds={new Set()}
      existingWorkouts={[]}
      onSave={vi.fn(async () => ({ status: "saved" }) as const)}
    />,
  );
  return { user };
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

function pickerOption(name: string): HTMLButtonElement {
  return within(screen.getByRole("dialog")).getByRole<HTMLButtonElement>(
    "button",
    { name: new RegExp(`^${name}`) },
  );
}

describe("WorkoutForm Add exercise outline after the limit (secondary-button-border-longhands)", () => {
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
