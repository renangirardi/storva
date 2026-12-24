import type { CSSProperties, ReactNode } from "react";
import { spacing } from "@/styles/tokens";

// A style sheet, not inline styles: `display` on the `<dialog>` itself would
// also show it while closed. The column is limited to the screen, and only
// the details shrink, so message and buttons stay on screen.
const DIALOG_WITH_DETAILS_CSS = `
dialog[open]:has(> [data-dialog-details]) {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - ${2 * spacing.md}px);
}`;

// `minHeight: 0` lets this flex item be shorter than its content.
const detailsStyle: CSSProperties = {
  minHeight: 0,
  overflowY: "auto",
  marginBottom: spacing.md,
};

export interface ConfirmDialogDetailsProps {
  id: string;
  children: ReactNode;
}

/** The part of a `ConfirmDialog` that scrolls when it is long. */
export default function ConfirmDialogDetails({
  id,
  children,
}: ConfirmDialogDetailsProps) {
  return (
    <>
      <style href="confirm-dialog-details" precedence="default">
        {DIALOG_WITH_DETAILS_CSS}
      </style>
      {/* Focusable, so the keyboard can scroll it. */}
      <div id={id} data-dialog-details tabIndex={0} style={detailsStyle}>
        {children}
      </div>
    </>
  );
}
