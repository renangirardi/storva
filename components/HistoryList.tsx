"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useHistoryDeletedNotice } from "@/hooks/useHistoryDeletedNotice";
import { useHistoryEntries } from "@/hooks/useHistoryEntries";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import HistoryDeletedNotice from "./HistoryDeletedNotice";
import HistoryEntriesPage from "./HistoryEntriesPage";
import HistoryLoading from "./HistoryLoading";

/** `/history`: the loading, failed-read and page states (workout-history, history-pagination). */
export default function HistoryList() {
  const { db } = useAppShell();
  const entries = useHistoryEntries(db);
  const deleted = useHistoryDeletedNotice();

  let body;
  if (entries.status === "failed") {
    body = (
      <p role="alert" style={{ margin: 0 }}>
        {HISTORY_MESSAGES.loadFailed}
      </p>
    );
  } else if (entries.status === "loading") {
    body = <HistoryLoading />;
  } else {
    body = <HistoryEntriesPage entries={entries.value} />;
  }
  return (
    <>
      {deleted && <HistoryDeletedNotice />}
      {body}
    </>
  );
}
