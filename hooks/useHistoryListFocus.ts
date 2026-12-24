"use client";

import { useEffect, useRef, useState } from "react";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import { recordKeyId } from "@/lib/domain/recordKeyId";

/** The first entry's link or, on a page with none, its first button. */
function focusFirstEntry(list: HTMLElement | null) {
  const first =
    list?.querySelector<HTMLElement>("li a") ??
    list?.querySelector<HTMLElement>("li button");
  first?.focus();
}

/**
 * Focus in the `/history` list: the first entry after a pager link, and after a
 * row left the page with its dialog open. Such a row that is no longer in
 * history at all is reported to `onNotFound` instead.
 */
export function useHistoryListFocus(
  page: number,
  entries: readonly HistoryEntry[],
  onNotFound: () => void,
) {
  const listRef = useRef<HTMLUListElement>(null);
  const focusOnArrival = useRef(false);
  const [closed, setClosed] = useState<{ id: string } | null>(null);
  const handledRef = useRef<{ id: string } | null>(null);

  // After a pager link, focus the first entry once the new page shows.
  useEffect(() => {
    if (focusOnArrival.current) {
      focusOnArrival.current = false;
      focusFirstEntry(listRef.current);
    }
  }, [page]);

  useEffect(() => {
    if (!closed || handledRef.current === closed) {
      return;
    }
    handledRef.current = closed;
    if (entries.some((entry) => recordKeyId(entry.key) === closed.id)) {
      focusFirstEntry(listRef.current);
    } else {
      onNotFound();
    }
  }, [closed, entries, onNotFound]);

  return {
    listRef,
    onFollow: () => {
      focusOnArrival.current = true;
    },
    onClosedByRemoval: (id: string) => setClosed({ id }),
  };
}
