import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { LoadFailedMessage, LoadingMessage } from "./LoadMessages";

describe("LoadFailedMessage", () => {
  it("completes the sentence with what failed to load", () => {
    render(<LoadFailedMessage what="this exercise" />);

    expect(screen.getByRole("alert").textContent).toBe(
      "Couldn't load this exercise. Reload storva to try again.",
    );
  });

  it("names the muscle groups when that is what failed", () => {
    render(<LoadFailedMessage what="the muscle groups" />);

    expect(screen.getByRole("alert").textContent).toBe(
      "Couldn't load the muscle groups. Reload storva to try again.",
    );
  });

  it("passes axe", async () => {
    const { container } = render(<LoadFailedMessage what="this exercise" />);

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("LoadingMessage", () => {
  it("is announced as a status and passes axe", async () => {
    const { container } = render(<LoadingMessage />);

    expect(screen.getByRole("status").textContent).toBe("Loading...");
    expect(await axe(container)).toHaveNoViolations();
  });
});
