import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { loadExercise } from "@/testing/exerciseFixtures";
import FilteredExerciseList from "./FilteredExerciseList";

function renderList() {
  render(
    <FilteredExerciseList
      exercises={[loadExercise("Bench press"), loadExercise("Squat")]}
      muscleGroups={[]}
      filterId="the-filter"
    />,
  );
  return {
    user: userEvent.setup(),
    filter: screen.getByRole("textbox", { name: "Filter exercises" }),
  };
}

describe("FilteredExerciseList", () => {
  it("gives the filter field the id focus falls back to", () => {
    expect(renderList().filter.id).toBe("the-filter");
  });

  it("keeps the matching rows only", async () => {
    const { user, filter } = renderList();

    await user.type(filter, "squ");

    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Squat/ })).toBeTruthy();
  });

  it("says when nothing matches", async () => {
    const { user, filter } = renderList();

    await user.type(filter, "xyz");

    expect(screen.getByRole("status").textContent).toBe(
      'No exercises match "xyz".',
    );
    expect(screen.queryByRole("list")).toBeNull();
  });
});
