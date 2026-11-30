import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import LoadingScreen from "./LoadingScreen";

describe("LoadingScreen", () => {
  it("announces the loading state instead of showing empty data", () => {
    render(<LoadingScreen />);

    expect(screen.getByRole("status").textContent).toBe("Loading...");
    expect(screen.getByRole("main").getAttribute("aria-busy")).toBe("true");
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<LoadingScreen />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
