"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import {
  dangerButtonStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";
import Icon, { type IconName } from "./Icon";

export interface ConfirmDialogProps {
  open: boolean;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Disables both buttons and Escape while the confirmed action runs. */
  busy?: boolean;
  /** Focused again whenever the dialog closes. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** `primary` for a confirmation that destroys nothing (`Finish`). */
  confirmTone?: "danger" | "primary";
  /** A decorative icon before `confirmLabel`; no icon when omitted. */
  confirmIcon?: IconName;
}

/**
 * A modal confirmation on the native `<dialog>`: `showModal()` makes the rest
 * of the page inert, which is what traps focus. Focus starts on `Cancel`, the
 * safe choice for a destructive action.
 */
export default function ConfirmDialog({
  open,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  busy = false,
  returnFocusRef,
  confirmTone = "danger",
  confirmIcon,
}: ConfirmDialogProps) {
  const messageId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Read in the `close` handler: tells a close the parent asked for apart
  // from one the browser did on its own.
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={messageId}
      onCancel={(event) => {
        // Escape: the parent's state decides when the dialog closes.
        event.preventDefault();
        if (!busy) {
          onCancel();
        }
      }}
      onClose={() => {
        returnFocusRef?.current?.focus();
        if (openRef.current) {
          onCancel();
        }
      }}
      style={{
        maxWidth: `calc(100vw - ${2 * spacing.md}px)`,
        padding: spacing.md,
        boxSizing: "border-box",
        backgroundColor: colors.surface,
        color: colors.text,
        border: `1px solid ${colors.borderStrong}`,
        borderRadius: radius.sheet,
      }}
    >
      <p id={messageId} style={{ margin: 0, marginBottom: spacing.md }}>
        {message}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: spacing.sm }}>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          style={
            confirmTone === "primary" ? primaryButtonStyle : dangerButtonStyle
          }
        >
          {confirmIcon && <Icon name={confirmIcon} />}
          {confirmLabel}
        </button>
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          disabled={busy}
          style={secondaryButtonStyle}
        >
          Cancel
        </button>
      </div>
    </dialog>
  );
}
