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
import ConfirmDialogDetails from "./ConfirmDialogDetails";
import Icon, { type IconName } from "./Icon";

export interface ConfirmDialogProps {
  open: boolean;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /**
   * The confirmed action runs: both buttons are `aria-disabled`, and they and
   * Escape do nothing. Callers stop a second call made before the next render.
   */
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
        <ConfirmDialogDetails id={detailsId}>{details}</ConfirmDialogDetails>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: spacing.sm }}>
        <button
          type="button"
          onClick={busy ? undefined : onConfirm}
          aria-disabled={busy ? true : undefined}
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
          onClick={busy ? undefined : onCancel}
          aria-disabled={busy ? true : undefined}
          style={secondaryButtonStyle}
        >
          Cancel
        </button>
      </div>
    </dialog>
  );
}
