"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useHistoryDeletedNotice } from "@/hooks/useHistoryDeletedNotice";
import { useHistoryEntries } from "@/hooks/useHistoryEntries";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { colors } from "@/styles/tokens";
import HistoryDeletedNotice from "./HistoryDeletedNotice";
import HistoryListItem from "./HistoryListItem";

/** `/history`'s list of finished workouts (workout-history scope item 3). */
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
    body = (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  } else if (entries.value.length === 0) {
    body = <p style={{ margin: 0 }}>{HISTORY_MESSAGES.empty}</p>;
  } else {
    body = (
      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
        {entries.value.map((entry) => (
          <HistoryListItem key={recordKeyId(entry.key)} entry={entry} />
        ))}
      </ul>
    );
  }
  return (
    <>
      {deleted && <HistoryDeletedNotice />}
      {body}
    </>
  );
}
