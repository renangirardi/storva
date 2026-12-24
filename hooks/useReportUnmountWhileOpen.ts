"use client";

import { useEffect, useRef } from "react";

/**
 * Reports an item that leaves the screen with its dialog still open (another
 * window removed or changed the record): the dialog goes with it, so it can't
 * hand focus back itself.
 */
export function useReportUnmountWhileOpen(open: boolean, report: () => void) {
  const latestRef = useRef({ open, report });
  useEffect(() => {
    latestRef.current = { open, report };
  });
  useEffect(
    () => () => {
      if (latestRef.current.open) {
        latestRef.current.report();
      }
    },
    [],
  );
}
