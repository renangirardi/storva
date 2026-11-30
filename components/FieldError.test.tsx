import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FieldError from "./FieldError";

describe("FieldError", () => {
  it("announces the message as an alert with the given id", () => {
    render(<FieldError id="name-error" message="Enter a name." />);

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Enter a name.");
    expect(alert.id).toBe("name-error");
  });

  it.each([undefined, ""])("renders nothing for the message %j", (message) => {
    const { container } = render(
      <FieldError id="name-error" message={message} />,
    );

    expect(container.innerHTML).toBe("");
  });
});
