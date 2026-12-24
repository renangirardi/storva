import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { spacing } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";
import ConfirmDialogDetails from "./ConfirmDialogDetails";

// jsdom has no layout: these check the rules that keep the buttons on a short
// screen and what they apply to, not the sizes a browser would compute.

function renderDialog(open: boolean, details?: string) {
  const { container } = render(
    <ConfirmDialog
      open={open}
      message="Sure?"
      confirmLabel="Yes"
      details={details}
      onConfirm={() => {}}
      onCancel={() => {}}
    />,
  );
  return container.querySelector("dialog") as HTMLDialogElement;
}

const sheet = () =>
  document.querySelector<HTMLStyleElement>(
    'style[data-href="confirm-dialog-details"]',
  );

/** The one rule's selector and declarations, as written. */
function columnRule() {
  const text = sheet()?.textContent ?? "";
  const [selector, body = ""] = text.split("{");
  const declarations = body
    .replace("}", "")
    .split(";")
    .map((line) => line.trim())
    .filter(Boolean);
  return { selector: selector.trim(), declarations };
}

describe("ConfirmDialogDetails", () => {
  // First in the file: React keeps a hoisted style sheet once added.
  it("adds no style sheet or scroll area to a dialog without details", () => {
    const dialog = renderDialog(true);

    expect(sheet()).toBeNull();
    expect(dialog.querySelector("[data-dialog-details]")).toBeNull();
    expect(dialog.children).toHaveLength(2);
    expect(dialog.style.display).toBe("");
  });

  it("is a focusable area that can shrink below its content and scroll", () => {
    render(
      <ConfirmDialogDetails id="affected">Long list</ConfirmDialogDetails>,
    );

    const area = screen.getByText("Long list");

    expect(area.id).toBe("affected");
    expect(area.tabIndex).toBe(0);
    expect(area.style.minHeight).toBe("0px");
    expect(area.style.overflowY).toBe("auto");
    expect(area.style.maxHeight).toBe("");
  });

  it("limits an open dialog that has it to a column as tall as the screen", () => {
    const dialog = renderDialog(true, "Long list");

    const { selector, declarations } = columnRule();

    expect(dialog.matches(selector)).toBe(true);
    expect(declarations).toEqual([
      "display: flex",
      "flex-direction: column",
      `max-height: calc(100dvh - ${2 * spacing.md}px)`,
    ]);
    const area = screen.getByText("Long list");
    expect(area.parentElement).toBe(dialog);
    expect(area.querySelector("button")).toBeNull();
  });

  it("gives a closed dialog no display, so it stays hidden", () => {
    const dialog = renderDialog(false, "Long list");

    expect(dialog.open).toBe(false);
    expect(dialog.matches(columnRule().selector)).toBe(false);
    expect(dialog.style.display).toBe("");
  });

  it("does not select an open dialog without details once the sheet exists", () => {
    renderDialog(true, "Long list");
    const { selector } = columnRule();

    render(<dialog open data-testid="plain" />);

    expect(screen.getByTestId("plain").matches(selector)).toBe(false);
  });
});
