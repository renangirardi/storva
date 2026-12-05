import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { dangerButtonStyle, primaryButtonStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";
import ConfirmDialog from "./ConfirmDialog";

const MESSAGE = 'Delete "Squat"? This can\'t be undone.';

/** A `#rrggbb` hex color as the `rgb(...)` text the DOM reports for an inline style. */
function toRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** A trigger button plus the dialog, wired the way a screen uses it. */
function Harness({
  onConfirm = vi.fn(),
  busy = false,
}: {
  onConfirm?: () => void;
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        message={MESSAGE}
        confirmLabel="Delete"
        onConfirm={onConfirm}
        onCancel={() => setOpen(false)}
        busy={busy}
        returnFocusRef={triggerRef}
      />
    </>
  );
}

async function openDialog() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Open" }));
  return user;
}

/**
 * What a browser does when Escape is pressed in a modal dialog: it fires a
 * cancelable `cancel` event. jsdom has no `showModal`, so it never does this
 * on its own.
 */
function pressEscapeInDialog(dialog: HTMLElement): void {
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
}

describe("ConfirmDialog", () => {
  it("is hidden while closed", () => {
    render(<Harness />);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens labelled by its message", async () => {
    render(<Harness />);

    await openDialog();

    expect(screen.getByRole("dialog", { name: MESSAGE })).toBeTruthy();
  });

  it("puts focus on Cancel, the safe choice, when it opens (criterion 21)", async () => {
    render(<Harness />);

    await openDialog();

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancel" }),
    );
  });

  it("calls onConfirm when the confirm button is pressed", async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const user = await openDialog();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("closes on Cancel and returns focus to the button that opened it (criterion 21)", async () => {
    render(<Harness />);
    const user = await openDialog();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Open" }),
    );
  });

  it("closes on Escape and returns focus to the button that opened it (criterion 21)", async () => {
    render(<Harness />);
    await openDialog();

    pressEscapeInDialog(screen.getByRole("dialog"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Open" }),
    );
  });

  it("stays open on Escape while busy and disables both buttons", async () => {
    const { rerender } = render(<Harness />);
    await openDialog();
    rerender(<Harness busy />);

    pressEscapeInDialog(screen.getByRole("dialog"));

    expect(screen.getByRole("dialog")).toBeTruthy();
    for (const name of ["Delete", "Cancel"]) {
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name }).disabled,
      ).toBe(true);
    }
  });

  it("uses native buttons for both actions", async () => {
    render(<Harness />);
    await openDialog();

    for (const name of ["Delete", "Cancel"]) {
      expect(screen.getByRole("button", { name }).tagName).toBe("BUTTON");
    }
  });

  it("bounds its panel with borderStrong (ui-palette-refresh criterion 3)", async () => {
    render(<Harness />);
    await openDialog();

    expect(screen.getByRole("dialog").style.borderColor).toBe(
      toRgb(colors.borderStrong),
    );
  });

  it("bounds its secondary Cancel button with borderStrong (ui-palette-refresh criterion 3)", async () => {
    render(<Harness />);
    await openDialog();

    expect(
      screen.getByRole("button", { name: "Cancel" }).style.borderColor,
    ).toBe(toRgb(colors.borderStrong));
  });

  it("has no detectable accessibility violations while open (criterion 21)", async () => {
    const { container } = render(<Harness />);
    await openDialog();

    expect(await axe(container)).toHaveNoViolations();
  });

  describe("confirmTone (workout-session: Finish destroys nothing)", () => {
    function confirmColour(tone?: "danger" | "primary"): string {
      render(
        <ConfirmDialog
          open
          message="Finish this workout?"
          confirmLabel="Finish"
          confirmTone={tone}
          onConfirm={vi.fn()}
          onCancel={vi.fn()}
        />,
      );
      return screen.getByRole("button", { name: "Finish" }).style
        .backgroundColor;
    }

    it("uses the danger colour by default", () => {
      expect(confirmColour()).toBe(
        toRgb(String(dangerButtonStyle.backgroundColor)),
      );
    });

    it("uses the primary colour for a primary confirmation", () => {
      expect(confirmColour("primary")).toBe(
        toRgb(String(primaryButtonStyle.backgroundColor)),
      );
    });
  });

  describe("in a browser with native modal dialogs", () => {
    // Minimal stand-in for the browser's dialog API: the open attribute plus
    // the `close` event that a real `close()` fires.
    const showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    const close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    });

    beforeEach(() => {
      showModal.mockClear();
      close.mockClear();
      Object.assign(HTMLDialogElement.prototype, { showModal, close });
    });

    afterEach(() => {
      const prototype = HTMLDialogElement.prototype as Partial<
        Pick<HTMLDialogElement, "showModal" | "close">
      >;
      delete prototype.showModal;
      delete prototype.close;
    });

    it("opens with showModal, which makes the rest of the page inert", async () => {
      render(<Harness />);

      await openDialog();

      expect(showModal).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Cancel" }),
      );
    });

    it("closes with close() on Cancel and returns focus to the opener", async () => {
      render(<Harness />);
      const user = await openDialog();

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(close).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Open" }),
      );
    });

    it("tells the parent when the browser closes the dialog on its own", async () => {
      render(<Harness />);
      await openDialog();
      const dialog = screen.getByRole<HTMLDialogElement>("dialog");

      act(() => {
        dialog.close();
      });

      // The parent's state followed: re-opening works, so it saw the close.
      expect(screen.queryByRole("dialog")).toBeNull();
      await openDialog();
      expect(screen.getByRole("dialog")).toBeTruthy();
    });
  });
});
