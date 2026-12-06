import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { REVEAL_FIELD_EVENT } from "@/lib/platform/revealField";

/** Calls `onReveal` when `revealAndFocus` asks for one of `ids`. */
function useRevealRequests(
  ids: readonly string[],
  onReveal: (id: string) => void,
) {
  const latest = useRef(onReveal);
  useLayoutEffect(() => {
    latest.current = onReveal;
  });
  const idsKey = ids.join(" ");
  useEffect(() => {
    const watched = idsKey.split(" ");
    function reveal(event: Event) {
      const id = (event as CustomEvent<string>).detail;
      if (watched.includes(id)) {
        latest.current(id);
      }
    }
    document.addEventListener(REVEAL_FIELD_EVENT, reveal);
    return () => document.removeEventListener(REVEAL_FIELD_EVENT, reveal);
  }, [idsKey]);
}

/**
 * Sets `focusLost` when the fields ref goes from `previous` to `next`.
 * React calls the ref with null before it removes the element, while the
 * element can still tell whether it holds focus. StrictMode detaches and
 * re-attaches fields that stay; if they still hold focus, nothing was lost,
 * so the flag never outlives that re-attach.
 */
function trackFocusLoss(
  previous: HTMLElement | null,
  next: HTMLElement | null,
  focusLost: { current: boolean },
) {
  if (next) {
    if (next.contains(document.activeElement)) {
      focusLost.current = false;
    }
  } else if (previous?.contains(document.activeElement)) {
    focusLost.current = true;
  }
}

/**
 * Open state and focus for fields shown only on demand, behind a toggle
 * button (docs/features/session-edit-sets-on-demand.md). The state is local
 * UI state, never stored, and starts closed. `mustShow` keeps the fields
 * shown whatever was chosen, e.g. while one of them holds a draft.
 *
 * Attach `buttonRef` to the toggle and `fieldsRef` to the element that
 * holds the fields. Focus entering the fields counts as choosing them
 * open, so they do not vanish between two of them once a draft is saved.
 * If the fields go while focus is inside them, focus moves to the toggle,
 * so it is never dropped on the page. A `revealAndFocus` call for one of
 * `fieldIds` while the fields are hidden shows them first.
 */
export function useOnDemandFields(
  mustShow: boolean,
  fieldIds: readonly string[],
) {
  const [chosenOpen, setChosenOpen] = useState(false);
  const open = chosenOpen || mustShow;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const fields = useRef<HTMLElement | null>(null);
  const focusLost = useRef(false);
  const focusOnRender = useRef<string | null>(null);

  const fieldsRef = useCallback((element: HTMLElement | null) => {
    trackFocusLoss(fields.current, element, focusLost);
    fields.current = element;
    element?.addEventListener("focusin", () => setChosenOpen(true));
  }, []);

  useRevealRequests(fieldIds, (id) => {
    focusOnRender.current = id;
    setChosenOpen(true);
  });

  // StrictMode detaches and re-attaches the ref of fields that stay, so
  // focus counts as lost only if it is no longer inside live fields.
  useLayoutEffect(() => {
    const lost =
      focusLost.current && !fields.current?.contains(document.activeElement);
    focusLost.current = false;
    if (lost) {
      buttonRef.current?.focus();
    }
    const id = focusOnRender.current;
    if (id !== null) {
      focusOnRender.current = null;
      document.getElementById(id)?.focus();
    }
  });

  /** Shows the fields, then focuses the element with `focusId`. */
  function openAndFocus(focusId: string) {
    if (open) {
      document.getElementById(focusId)?.focus();
    } else {
      focusOnRender.current = focusId;
    }
    setChosenOpen(true);
  }

  /** Hides the fields, unless `mustShow` still holds them open. */
  function close() {
    setChosenOpen(false);
  }

  return { open, buttonRef, fieldsRef, openAndFocus, close };
}
