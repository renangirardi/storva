"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import {
  historyPageNoticeText,
  resolveHistoryPage,
  sliceHistoryPage,
} from "@/lib/domain/historyPages";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { spacing } from "@/styles/tokens";
import HistoryListItem from "./HistoryListItem";
import HistoryPager from "./HistoryPager";

export interface HistoryEntriesPageProps {
  /** Every finished entry, in list order. */
  entries: readonly HistoryEntry[];
}

/**
 * The page of `entries` the address asks for, with its notice and pager
 * (history-pagination scope items 2-5). Rendered only once entries are known.
 */
export default function HistoryEntriesPage({
  entries,
}: HistoryEntriesPageProps) {
  // `null` outside the App Router (a component test without a router).
  const values = useSearchParams()?.getAll("page") ?? [];
  const { page, pageCount, notice } = resolveHistoryPage(
    values,
    entries.length,
  );
  const listRef = useRef<HTMLUListElement>(null);
  const focusOnArrival = useRef(false);

  // After a pager link, focus the first entry's link once the new page shows.
  useEffect(() => {
    if (focusOnArrival.current) {
      focusOnArrival.current = false;
      listRef.current?.querySelector<HTMLElement>("li a")?.focus();
    }
  }, [page]);

  return (
    <>
      {notice && (
        <p role="status" style={{ margin: 0, marginBottom: spacing.md }}>
          {historyPageNoticeText(notice)}
        </p>
      )}
      {entries.length === 0 ? (
        <p style={{ margin: 0 }}>{HISTORY_MESSAGES.empty}</p>
      ) : (
        <>
          <ul
            ref={listRef}
            style={{ margin: 0, padding: 0, listStyle: "none" }}
          >
            {sliceHistoryPage(entries, page).map((entry) => (
              <HistoryListItem key={recordKeyId(entry.key)} entry={entry} />
            ))}
          </ul>
          <HistoryPager
            page={page}
            pageCount={pageCount}
            onFollow={() => {
              focusOnArrival.current = true;
            }}
          />
        </>
      )}
    </>
  );
}
