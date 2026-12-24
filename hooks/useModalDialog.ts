"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Opens and closes a native `<dialog>` to match `open`, focusing `Cancel` on
 * the way in. `openRef` is for the `close` handler: it tells a close the
 * parent asked for apart from one the browser did on its own.
 */
export function useModalDialog(
  open: boolean,
  returnFocusRef?: RefObject<HTMLElement | null>,
) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    // jsdom has no showModal/close; the attribute keeps the dialog testable.
    const supportsModal = typeof dialog.showModal === "function";
    if (open && !dialog.open) {
      if (supportsModal) {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      if (supportsModal) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        returnFocusRef?.current?.focus();
      }
    }
  }, [open, returnFocusRef]);

  return { dialogRef, cancelRef, openRef };
}
