"use client";

import { useRef, useState } from "react";

/**
 * Runs one async action at a time. State updates are not synchronous, so a
 * fast double tap could pass a `busy` check twice; the ref closes that gap.
 */
export function useGuardedAction(): {
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
} {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  async function run(action: () => Promise<void>): Promise<void> {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}
