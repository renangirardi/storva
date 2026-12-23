"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Moves focus once a removed list item has left the screen, to the first of
 * `targetIds` then in the document, or else to what `fallback` finds. Returns
 * the function that reports the removal, which may run before or after the list
 * has updated.
 */
export function useFocusAfterRemoval(
  presentIds: readonly string[],
  targetIds: readonly string[],
  fallback?: () => HTMLElement | null | undefined,
): (id: string) => void {
  const [removal, setRemoval] = useState<{ id: string } | null>(null);
  const handledRef = useRef<{ id: string } | null>(null);

  useEffect(() => {
    if (
      !removal ||
      handledRef.current === removal ||
      presentIds.includes(removal.id)
    ) {
      return;
    }
    handledRef.current = removal;
    const target = targetIds
      .map((id) => document.getElementById(id))
      .find((element) => element !== null);
    (target ?? fallback?.())?.focus();
  }, [removal, presentIds, targetIds, fallback]);

  return (id) => setRemoval({ id });
}
