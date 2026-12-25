"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import {
  reserveSpaceForBar,
  scrollFocusedClearOf,
} from "@/lib/platform/bottomBarClearance";

/**
 * For a bar that floats over the bottom of the screen: while it is mounted,
 * a focused control stops clear of it, and one it covers on arrival is
 * scrolled clear once. Attach the returned ref to the bar.
 */
export function useBottomBarClearance<T extends Element>(
  extraPx: number,
): RefObject<T | null> {
  const ref = useRef<T>(null);
  // A layout effect, so when this bar replaces another in one render its space
  // is reserved before the other's passive cleanup runs, with no gap between.
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) {
      return;
    }
    const release = reserveSpaceForBar(bar, extraPx);
    scrollFocusedClearOf(bar);
    return release;
  }, [extraPx]);
  return ref;
}
