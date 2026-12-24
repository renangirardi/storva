"use client";

import { useSearchParams } from "next/navigation";
import { useHistoryListFocus } from "@/hooks/useHistoryListFocus";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import {
  historyPageNoticeText,
  resolveHistoryPage,
  sliceHistoryPage,
} from "@/lib/domain/historyPages";
import { spacing } from "@/styles/tokens";
import HistoryEntryRows from "./HistoryEntryRows";
import HistoryPager from "./HistoryPager";
import type { HistoryRowOutcome } from "./HistoryRowDelete";

export interface HistoryEntriesPageProps {
  db: StorvaDatabase;
  /** Every history entry, in list order. */
  entries: readonly HistoryEntry[];
  /** A row's delete ended, or its record left history while being confirmed. */
  onRowGone: (outcome: HistoryRowOutcome) => void;
}

/**
 * The page of `entries` the address asks for, with its notice and pager
 * (history-pagination scope items 2-5). Rendered only once entries are known.
 */
export default function HistoryEntriesPage({
  db,
  entries,
  onRowGone,
}: HistoryEntriesPageProps) {
  // `null` outside the App Router (a component test without a router).
  const values = useSearchParams()?.getAll("page") ?? [];
  const { page, pageCount, notice } = resolveHistoryPage(
    values,
    entries.length,
  );
  const { listRef, onFollow, onClosedByRemoval } = useHistoryListFocus(
    page,
    entries,
    () => onRowGone("not-found"),
  );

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
          <HistoryEntryRows
            ref={listRef}
            entries={sliceHistoryPage(entries, page)}
            actions={{ db, onGone: onRowGone, onClosedByRemoval }}
          />
          <HistoryPager page={page} pageCount={pageCount} onFollow={onFollow} />
        </>
      )}
    </>
  );
}
