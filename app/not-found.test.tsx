import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import NotFoundPage from "./not-found";

describe("NotFoundPage", () => {
  it("leaves its title in neutral text, not an area accent (ui-palette-refresh criterion 5)", () => {
    render(<NotFoundPage />);

    // No colour of its own: it inherits the body colour, colors.text.
    expect(screen.getByRole("heading", { level: 1 }).style.color).toBe("");
  });

  it("shows the app's own Page not found heading", () => {
    render(<NotFoundPage />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Page not found",
    );
  });

  it("links to Home", () => {
    render(<NotFoundPage />);

    expect(
      screen.getByRole("link", { name: "Go to Home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("offers no other link or button", () => {
    render(<NotFoundPage />);

    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<NotFoundPage />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
