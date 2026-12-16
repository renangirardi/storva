import { useRef, useState } from "react";
import type { SessionEditor } from "@/lib/db/createSessionEditor";
import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";

export interface UseFinishFlowOptions {
  editor: SessionEditor;
  workoutName: string;
  /** Moves focus to the field named by an invalid-field result. */
  focusField: (key: string) => void;
  onFinished: (workoutName: string, outcomes: EntryFinishOutcome[]) => void;
}

/** The Finish button's flow: check, confirm in a dialog, then finish once. */
export function useFinishFlow({
  editor,
  workoutName,
  focusField,
  onFinished,
}: UseFinishFlowOptions) {
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  // State updates are not synchronous, so a fast double tap on `Finish` in
  // the dialog could finish twice; the ref closes that gap.
  const finishingRef = useRef(false);

  async function handleClick() {
    const result = await editor.prepareFinish();
    if (result.status === "ready") {
      setConfirming(true);
    } else if (result.status === "invalid-field") {
      focusField(result.key);
    }
  }

  async function handleConfirm() {
    if (finishingRef.current) {
      return;
    }
    finishingRef.current = true;
    setFinishing(true);
    const result = await editor.confirmFinish(() => new Date());
    finishingRef.current = false;
    setFinishing(false);
    setConfirming(false);
    if (result.status === "finished") {
      onFinished(workoutName, result.outcomes);
    }
  }

  return {
    confirming,
    finishing,
    handleClick,
    handleConfirm,
    cancel: () => setConfirming(false),
  };
}
