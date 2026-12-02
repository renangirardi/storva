import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { localTime } from "@/testing/sessionFixtures";
import WorkoutInProgressSection from "./WorkoutInProgressSection";

const databases = testDatabaseFactory("storva-in-progress-section-test");

afterEach(() => databases.dispose());

const SESSION = {
  id: "00000000-0000-4000-8000-00000000f00d",
  workoutName: "<b>Push day</b>",
  startedAt: localTime(2026, 10, 30, 7, 3).toISOString(),
};

describe("WorkoutInProgressSection (scope item 3)", () => {
  it("shows the workout as plain text, the local start time, Resume and Discard", () => {
    const { container } = render(
      <WorkoutInProgressSection db={databases.open()} session={SESSION} />,
    );

    const region = screen.getByRole("region", { name: "Workout in progress" });
    expect(within(region).getByText("<b>Push day</b>")).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
    expect(within(region).getByText("Started 30 Nov 2026, 07:03")).toBeTruthy();
    expect(
      within(region).getByRole("link", { name: "Resume" }).getAttribute("href"),
    ).toBe("/session");
    expect(
      within(region).getByRole("button", { name: "Discard workout" }),
    ).toBeTruthy();
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(
      <WorkoutInProgressSection db={databases.open()} session={SESSION} />,
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
