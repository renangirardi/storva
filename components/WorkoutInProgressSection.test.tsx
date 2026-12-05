import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { localTime } from "@/testing/sessionFixtures";
import { expectLeadingActionIcon } from "@/testing/actionIcon";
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

describe("WorkoutInProgressSection action icons (ui-icons-actions-lists criterion 2)", () => {
  it("puts the start icon first in Resume, keeping its text, name and href", () => {
    render(
      <WorkoutInProgressSection db={databases.open()} session={SESSION} />,
    );

    const resume = screen.getByRole("link", { name: "Resume" });
    expectLeadingActionIcon(resume, "lucide-play");
    expect(resume.textContent).toBe("Resume");
    expect(resume.getAttribute("href")).toBe("/session");
  });

  it("adds icons only inside its buttons and links, none to the in-progress text (Out of scope)", () => {
    render(
      <WorkoutInProgressSection db={databases.open()} session={SESSION} />,
    );

    const region = screen.getByRole("region", { name: "Workout in progress" });
    const svgs = [...region.querySelectorAll("svg")];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg.closest("a, button")).not.toBeNull();
    }
    expect(
      within(region).getByText("<b>Push day</b>").querySelector("svg"),
    ).toBeNull();
  });
});
