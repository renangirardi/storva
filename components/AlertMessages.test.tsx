import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AlertMessages from "./AlertMessages";

describe("AlertMessages", () => {
  it("renders nothing without messages", () => {
    const { container } = render(<AlertMessages messages={[]} />);

    expect(container.innerHTML).toBe("");
  });

  it("holds every message in one alert, in order", () => {
    render(<AlertMessages messages={["First.", "Second."]} />);

    const lines = screen.getByRole("alert").querySelectorAll("p");
    expect(Array.from(lines, (line) => line.textContent)).toEqual([
      "First.",
      "Second.",
    ]);
  });
});
