import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { sectionTitleStyle } from "@/styles/controls";
import UnreadableExercisesSection from "./UnreadableExercisesSection";

const databases = testDatabaseFactory("storva-unreadable-section-test");

afterEach(() => databases.dispose());

function renderSection(...names: (string | undefined)[]) {
  return render(
    <UnreadableExercisesSection
      db={databases.open()}
      exercises={names.map((name, index) => ({ key: index + 1, name }))}
      headingId="heading"
      onGone={vi.fn()}
    />,
  );
}

describe("UnreadableExercisesSection", () => {
  it("is a region under a focusable h2", () => {
    renderSection("Bench press");

    expect(
      screen.getByRole("region", { name: "Unreadable exercises" }),
    ).toBeTruthy();
    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading.id).toBe("heading");
    expect(heading.tabIndex).toBe(-1);
    expect(heading.style.fontSize).toBe(`${sectionTitleStyle.fontSize}px`);
  });

  it("numbers the delete buttons in the order given", () => {
    renderSection("Bench press", undefined, undefined);

    expect(
      screen
        .getAllByRole("button", { name: /^Delete exercise/ })
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual([
      "Delete exercise that can't be read, 1 of 3",
      "Delete exercise that can't be read, 2 of 3",
      "Delete exercise that can't be read, 3 of 3",
    ]);
  });

  it("has no detectable violations with named and unnamed items", async () => {
    const { container } = renderSection("Bench press", undefined);

    expect(await axe(container)).toHaveNoViolations();
  });
});
