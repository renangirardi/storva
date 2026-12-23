"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Moves focus once a removed list item has left the screen, to the first of
 * `targetIds` then in the document. Returns the function that reports the
 * removal, which may run before or after the list has updated.
 */
export function useFocusAfterRemoval(
  presentIds: readonly string[],
  targetIds: readonly string[],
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
    targetIds
      .map((id) => document.getElementById(id))
      .find((element) => element !== null)
      ?.focus();
  }, [removal, presentIds, targetIds]);

  return (id) => setRemoval({ id });
}
