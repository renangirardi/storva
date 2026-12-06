import { type RefObject, useEffect, useRef, useState } from "react";
import type { SessionEditor } from "@/lib/db/createSessionEditor";
import type { SessionEdit } from "@/lib/domain/applySessionEdit";
import {
  isExerciseDone,
  scrollTriggerExerciseId,
  sessionScrollTarget,
} from "@/lib/domain/sessionScrollTarget";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { preferredScrollBehavior } from "@/lib/platform/preferredScrollBehavior";

interface PendingScroll {
  exerciseId: string;
  /** What had focus when the action was taken. */
  trigger: Element | null;
}

interface ScrollTargets {
  headings: ReadonlyMap<string, HTMLHeadingElement>;
  finishButton: HTMLButtonElement | null;
}

/** Scrolls `region` into view, then focuses `focusTarget` without a second scroll. */
function moveTo(
  region: Element | null | undefined,
  focusTarget: HTMLElement | null | undefined,
  block: ScrollLogicalPosition,
) {
  if (!region || !focusTarget) {
    return;
  }
  region.scrollIntoView({ block, behavior: preferredScrollBehavior() });
  focusTarget.focus({ preventScroll: true });
}

/**
 * Runs a waiting scroll once the rendered exercises show its exercise done.
 * Returns whether it is settled (run or dropped), so it stops waiting.
 */
function runWhenShown(
  waiting: PendingScroll,
  exercises: readonly SessionExercise[],
  targets: ScrollTargets,
): boolean {
  if (!isExerciseDone(exercises, waiting.exerciseId)) {
    return false;
  }
  if (document.activeElement === waiting.trigger) {
    const target = sessionScrollTarget(exercises);
    if (target.kind === "finish") {
      moveTo(targets.finishButton, targets.finishButton, "nearest");
    } else {
      const heading = targets.headings.get(target.exerciseId);
      moveTo(heading?.closest("section"), heading, "start");
    }
  }
  return true;
}

/**
 * Moves the screen on to the next exercise once the current one is done
 * (docs/features/session-scroll-to-next-exercise.md). `handleEdit` replaces
 * `editor.act` for the sections. A qualifying action the editor reports as
 * stored waits until the rendered session shows its exercise done, then
 * scrolls the new current section into view and focuses its heading, or
 * scrolls to and focuses `Finish workout`, if focus is still where it was
 * when the action was taken. Any later action cancels a scroll still waiting.
 */
export function useScrollToNextExercise(
  exercises: readonly SessionExercise[],
  act: SessionEditor["act"],
  finishButtonRef: RefObject<HTMLButtonElement | null>,
) {
  const headings = useRef(new Map<string, HTMLHeadingElement>());
  const lastAction = useRef(0);
  const pending = useRef<PendingScroll | null>(null);
  const [storedCount, setStoredCount] = useState(0);

  useEffect(() => {
    const targets = {
      headings: headings.current,
      finishButton: finishButtonRef.current,
    };
    if (pending.current && runWhenShown(pending.current, exercises, targets)) {
      pending.current = null;
    }
  }, [exercises, storedCount, finishButtonRef]);

  function handleEdit(edit: SessionEdit) {
    const action = ++lastAction.current;
    pending.current = null;
    const exerciseId = scrollTriggerExerciseId(edit, exercises);
    if (!exerciseId) {
      act(edit);
      return;
    }
    const trigger = document.activeElement;
    act(edit, (stored) => {
      if (action === lastAction.current && isExerciseDone(stored, exerciseId)) {
        pending.current = { exerciseId, trigger };
        setStoredCount((count) => count + 1);
      }
    });
  }

  const headingRef =
    (exerciseId: string) => (element: HTMLHeadingElement | null) => {
      if (element) {
        headings.current.set(exerciseId, element);
      } else {
        headings.current.delete(exerciseId);
      }
    };

  return { handleEdit, headingRef };
}
