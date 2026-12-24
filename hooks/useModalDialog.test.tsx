import { render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useModalDialog } from "./useModalDialog";

function Harness({ open }: { open: boolean }) {
  const opener = useRef<HTMLButtonElement>(null);
  const { dialogRef, cancelRef, openRef } = useModalDialog(open, opener);
  return (
    <>
      <button ref={opener} type="button">
        Opener
      </button>
      <dialog ref={dialogRef} data-testid="dialog">
        <button ref={cancelRef} type="button">
          Cancel
        </button>
        <button type="button" onClick={() => (openRef.current = open)}>
          Other
        </button>
      </dialog>
    </>
  );
}

const dialog = () => screen.getByTestId("dialog") as HTMLDialogElement;

/** jsdom has neither method; these flip the attribute as a browser would. */
function addModalMethods() {
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  const close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
  Object.assign(HTMLDialogElement.prototype, { showModal, close });
  return { showModal, close };
}

afterEach(() => {
  const prototype = HTMLDialogElement.prototype as unknown as Record<
    string,
    unknown
  >;
  delete prototype.showModal;
  delete prototype.close;
});

describe("useModalDialog", () => {
  it("opens with Cancel focused and gives focus back on closing", () => {
    const view = render(<Harness open={false} />);
    expect(dialog().open).toBe(false);

    view.rerender(<Harness open />);
    expect(dialog().open).toBe(true);
    expect(document.activeElement?.textContent).toBe("Cancel");

    view.rerender(<Harness open={false} />);
    expect(dialog().open).toBe(false);
    expect(document.activeElement?.textContent).toBe("Opener");
  });

  it("uses the modal methods where the browser has them", () => {
    const { showModal, close } = addModalMethods();
    const view = render(<Harness open />);

    view.rerender(<Harness open={false} />);

    expect(showModal).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
