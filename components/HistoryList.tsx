"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useHistoryEntries } from "@/hooks/useHistoryEntries";
import { useHistoryLine } from "@/hooks/useHistoryLine";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import HistoryDeletedNotice from "./HistoryDeletedNotice";
import HistoryEntriesPage from "./HistoryEntriesPage";
import HistoryLoading from "./HistoryLoading";

/** `/history`: the loading, failed-read and page states (workout-history, history-pagination). */
export default function HistoryList() {
  const { db } = useAppShell();
  const entries = useHistoryEntries(db);
  const { line, lineRef, showLine } = useHistoryLine();

  let body;
  if (entries.status === "failed") {
    body = (
      <p role="alert" style={{ margin: 0 }}>
        {HISTORY_MESSAGES.loadFailed}
      </p>
    );
  } else if (entries.status === "loading" || !db) {
    body = <HistoryLoading />;
  } else {
    body = (
      <HistoryEntriesPage
        db={db}
        entries={entries.value}
        onRowGone={(outcome) =>
          showLine(
            outcome === "deleted"
              ? HISTORY_MESSAGES.deleted
              : HISTORY_MESSAGES.notFound,
          )
        }
      />
    );
  }
  return (
    <>
      {line && <HistoryDeletedNotice ref={lineRef} message={line.message} />}
      {body}
    </>
  );
}
