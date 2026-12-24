"use client";

import { useCallback, useRef, useState } from "react";

type Flow = "export" | "import";

/** One flow's side of the lock, held from its first tap to its end. */
export interface FlowLock {
  /** `false` when a flow, this one included, already holds the lock. */
  take: () => boolean;
  free: () => void;
}

/** For a flow with nothing to exclude. */
export const UNSHARED: FlowLock = { take: () => true, free: () => {} };

/**
 * Lets only one of export and import work or ask at a time. The ref answers a
 * tap that comes before the next render; the state redraws the buttons. It
 * lives with the screen, so leaving `/settings` leaves nothing locked.
 */
export function useExportImportLock() {
  const holder = useRef<Flow | null>(null);
  const [held, setHeld] = useState<Flow | null>(null);

  const isTakenFrom = useCallback(
    (flow: Flow) => holder.current !== null && holder.current !== flow,
    [],
  );
  const takeFor = useCallback((flow: Flow) => {
    if (holder.current) return false;
    holder.current = flow;
    setHeld(flow);
    return true;
  }, []);
  const freeFor = useCallback((flow: Flow) => {
    if (holder.current !== flow) return;
    holder.current = null;
    setHeld(null);
  }, []);

  const side = (flow: Flow) => ({
    /** The other flow held it at the last render. */
    blocked: held !== null && held !== flow,
    /** The other flow holds it now. */
    isTaken: () => isTakenFrom(flow),
    take: () => takeFor(flow),
    free: () => freeFor(flow),
  });

  return { exporting: side("export"), importing: side("import") };
}

export type ImportLock = ReturnType<typeof useExportImportLock>["importing"];
