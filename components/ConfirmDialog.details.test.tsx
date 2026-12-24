import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ConfirmDialog from "./ConfirmDialog";

function renderDialog(details?: string) {
  render(
    <ConfirmDialog
      open
      message="Sure?"
      confirmLabel="Yes"
      details={details}
      onConfirm={() => {}}
      onCancel={() => {}}
    />,
  );
  return screen.getByRole("dialog", { name: "Sure?" });
}

describe("ConfirmDialog details", () => {
  it("shows them between message and buttons and reads them as the description", () => {
    const dialog = renderDialog("What is affected");

    const details = screen.getByText("What is affected");

    expect(dialog.getAttribute("aria-describedby")).toBe(details.id);
    expect([...dialog.children].map((child) => child.textContent)).toEqual([
      "Sure?",
      "What is affected",
      "YesCancel",
    ]);
    expect(document.activeElement?.textContent).toBe("Cancel");
  });

  it.each([undefined, ""])("adds nothing without details (%j)", (details) => {
    const dialog = renderDialog(details);

    expect(dialog.hasAttribute("aria-describedby")).toBe(false);
    expect(dialog.querySelector("[tabindex]")).toBeNull();
    expect(dialog.children).toHaveLength(2);
  });
});
