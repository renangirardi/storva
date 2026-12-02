import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import WorkoutSavedSummary from "./WorkoutSavedSummary";

const LINES = [
  "Bench press: 12 kg x 8 reps · rest 120s",
  "<b>Running</b>: no sets done, defaults unchanged",
];

describe("WorkoutSavedSummary (criterion 18)", () => {
  it("moves focus to Workout saved., announced as a status", () => {
    render(<WorkoutSavedSummary lines={LINES} />);

    const saved = screen.getByText("Workout saved.");
    expect(saved.getAttribute("role")).toBe("status");
    expect(document.activeElement).toBe(saved);
  });

  it("lists one line per exercise in order, as plain text, then a Home link", () => {
    const { container } = render(<WorkoutSavedSummary lines={LINES} />);

    expect(
      within(screen.getByRole("list"))
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(LINES);
    expect(container.querySelector("b")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<WorkoutSavedSummary lines={LINES} />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
