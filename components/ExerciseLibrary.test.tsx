import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { ExerciseLibrary as Library } from "@/lib/db/listExercises";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import ExerciseLibrary from "./ExerciseLibrary";

const databases = testDatabaseFactory("storva-exercise-library-test");
const BROKEN = [{ key: "broken", name: "Bench press" }];

afterEach(() => databases.dispose());

function renderLibrary(library: Library, muscleGroups: [] | undefined = []) {
  return render(
    <ExerciseLibrary
      db={databases.open()}
      library={library}
      muscleGroups={muscleGroups}
    />,
  );
}

const filter = () =>
  screen.queryByRole("textbox", { name: "Filter exercises" });
const section = () =>
  screen.queryByRole("region", { name: "Unreadable exercises" });

describe("ExerciseLibrary", () => {
  it("says No exercises yet. only when both lists are empty", () => {
    renderLibrary({ readable: [], unreadable: [] });

    expect(screen.getByText("No exercises yet.").tabIndex).toBe(-1);
    expect(section()).toBeNull();
    expect(filter()).toBeNull();
  });

  it("shows no section when everything can be read", () => {
    renderLibrary({ readable: [loadExercise("Squat")], unreadable: [] });

    expect(section()).toBeNull();
    expect(filter()).toBeTruthy();
  });

  it("puts the section above the filter", () => {
    renderLibrary({ readable: [loadExercise("Squat")], unreadable: BROKEN });

    expect(
      section()!.compareDocumentPosition(filter()!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("says No other exercises. below the section, with no filter", async () => {
    const { container } = renderLibrary({ readable: [], unreadable: BROKEN });

    const others = screen.getByText("No other exercises.");
    expect(
      section()!.compareDocumentPosition(others) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(filter()).toBeNull();
    expect(screen.queryByText("No exercises yet.")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("keeps the section and its Delete when muscle groups failed to load", () => {
    renderLibrary({ readable: [], unreadable: BROKEN }, undefined);

    expect(
      screen.getByRole("button", {
        name: "Delete exercise that can't be read",
      }),
    ).toBeTruthy();
  });
});
