"use client";

import { useRef, useState } from "react";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import { logEvent } from "@/lib/platform/logEvent";
import { alertBoxStyle, secondaryButtonStyle } from "@/styles/controls";
import ConfirmDialog from "./ConfirmDialog";
import Icon from "./Icon";

export interface ConfirmedDiscardButtonProps {
  confirmation: string;
  /** Deletes the record; `false` when there was nothing left to delete. */
  discard: () => Promise<boolean>;
  /** Called once this tap deleted the record. */
  onDiscarded?: () => void;
  /** Must start with `Discard workout`, the visible label (WCAG 2.5.3). */
  accessibleName?: string;
}

/** `Discard workout`, confirmed in a dialog, then a permanent delete. */
export default function ConfirmedDiscardButton({
  confirmation,
  discard,
  onDiscarded,
  accessibleName,
}: ConfirmedDiscardButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // State updates are not synchronous, so a fast double tap could pass a
  // `busy` check twice; the ref closes that gap.
  const busyRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  async function handleConfirm() {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const discarded = await discard();
      setConfirming(false);
      setFailed(false);
      // Otherwise another window changed it first; the live views show what
      // is left.
      if (discarded) {
        onDiscarded?.();
      }
    } catch (error) {
      logEvent("error", "Discarding a workout session failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setConfirming(false);
      setFailed(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        ref={buttonRef}
        type="button"
        aria-label={accessibleName}
        onClick={() => setConfirming(true)}
        style={secondaryButtonStyle}
      >
        <Icon name="discard" />
        Discard workout
      </button>
      {failed && (
        <p role="alert" style={alertBoxStyle}>
          {SESSION_MESSAGES.discardFailed}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        message={confirmation}
        confirmLabel="Discard"
        confirmIcon="discard"
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirming(false)}
        busy={busy}
        returnFocusRef={buttonRef}
      />
    </div>
  );
}
