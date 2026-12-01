import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { Exercise } from "@/lib/domain/exercise";
import { loadExercise } from "@/testing/exerciseFixtures";
import { formItem } from "@/testing/workoutFixtures";
import WorkoutItemRow from "./WorkoutItemRow";

const BENCH = loadExercise("Bench press");
const IDS = { sets: "s", moveUp: "u", moveDown: "d", remove: "r" };

function renderRow(
  exercise: Exercise | undefined,
  position: number,
  count: number,
) {
  const handlers = {
    onSetsChange: vi.fn(),
    onMove: vi.fn(),
    onRemove: vi.fn(),
  };
  const user = userEvent.setup();
  const view = render(
    <ol>
      <WorkoutItemRow
        item={formItem(BENCH.id, "4")}
        exercise={exercise}
        position={position}
        count={count}
        ids={IDS}
        {...handlers}
      />
    </ol>,
  );
  return { user, ...handlers, ...view };
}

describe("WorkoutItemRow", () => {
  it("shows the position, name and defaults", () => {
    renderRow(BENCH, 2, 3);

    expect(screen.getByText("2. Bench press")).toBeTruthy();
    expect(screen.getByText("10 kg x 10 reps · rest 90s")).toBeTruthy();
  });

  it("names Move up after the exercise", () => {
    renderRow(BENCH, 2, 3);

    const moveUp = screen.getByRole("button", { name: "Move up, Bench press" });
    expect(moveUp.textContent).toBe("Move up");
  });

  it("shows Move down as its visible text, with the exercise only in the name", () => {
    renderRow(BENCH, 2, 3);

    const moveDown = screen.getByRole("button", {
      name: "Move down, Bench press",
    });
    expect(moveDown.textContent).toBe("Move down");
  });

  it.each([
    ["Move up, Bench press", -1],
    ["Move down, Bench press", 1],
  ] as const)("reports %s", async (name, direction) => {
    const { user, onMove } = renderRow(BENCH, 2, 3);

    await user.click(screen.getByRole("button", { name }));

    expect(onMove).toHaveBeenCalledWith(direction);
  });

  it("disables both moves for the only row", async () => {
    const { user, onMove } = renderRow(BENCH, 1, 1);

    await user.click(screen.getByRole("button", { name: /^Move up/ }));
    await user.click(screen.getByRole("button", { name: /^Move down/ }));

    expect(onMove).not.toHaveBeenCalled();
  });

  it("reports Remove", async () => {
    const { user, onRemove } = renderRow(BENCH, 1, 1);

    await user.click(
      screen.getByRole("button", { name: "Remove Bench press" }),
    );

    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("shows Missing exercise without a defaults line (criterion 20)", () => {
    renderRow(undefined, 1, 1);

    expect(screen.getByText("1. Missing exercise")).toBeTruthy();
    expect(screen.queryByText(/rest/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Remove Missing exercise" }),
    ).toBeTruthy();
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { container } = renderRow(BENCH, 1, 2);

    expect(await axe(container)).toHaveNoViolations();
  });
});
