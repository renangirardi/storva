"use client";

import {
  useId,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { useModalDialog } from "@/hooks/useModalDialog";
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
  /** Shown between message and buttons, and read as the description. */
  details?: ReactNode;
}

const dialogStyle: CSSProperties = {
  maxWidth: `calc(100vw - ${2 * spacing.md}px)`,
  padding: spacing.md,
  boxSizing: "border-box",
  backgroundColor: colors.surface,
  color: colors.text,
  border: `1px solid ${colors.borderStrong}`,
  borderRadius: radius.sheet,
};

// Long details scroll here, so the buttons stay on screen.
const detailsStyle: CSSProperties = {
  maxHeight: "50vh",
  overflowY: "auto",
  marginBottom: spacing.md,
};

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
  details,
}: ConfirmDialogProps) {
  const messageId = useId();
  const detailsId = useId();
  const { dialogRef, cancelRef, openRef } = useModalDialog(
    open,
    returnFocusRef,
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={messageId}
      aria-describedby={details ? detailsId : undefined}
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
      style={dialogStyle}
    >
      <p id={messageId} style={{ margin: 0, marginBottom: spacing.md }}>
        {message}
      </p>
      {details && (
        // Focusable, so the keyboard can scroll it.
        <div id={detailsId} tabIndex={0} style={detailsStyle}>
          {details}
        </div>
      )}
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
