"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { markHistoryEntryDeleted } from "@/hooks/useHistoryDeletedNotice";
import { useHistoryEntry } from "@/hooks/useHistoryEntry";
import { useLeaveScreen } from "@/hooks/useLeaveScreen";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { colors } from "@/styles/tokens";
import DeleteHistoryEntrySection from "./DeleteHistoryEntrySection";
import HistorySessionDetail from "./HistorySessionDetail";
import UnreadableHistoryDetail from "./UnreadableHistoryDetail";

/** `/history/entry?id=`: one past workout (workout-history scope 4-6, 9). */
export default function HistoryEntryScreen() {
  const { db } = useAppShell();
  const id = useSearchParams().get("id");
  const entry = useHistoryEntry(db, id);
  const { leaving, leave } = useLeaveScreen("/history");
  const [missing, setMissing] = useState(false);

  if (leaving) {
    return null;
  }
  if (entry.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {HISTORY_MESSAGES.loadFailed}
      </p>
    );
  }
  if (id !== null && entry.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  const current = entry.status === "ready" ? entry.value : undefined;
  if (!db || id === null || missing || !current) {
    return <p style={{ margin: 0 }}>{HISTORY_MESSAGES.notFound}</p>;
  }
  return (
    <>
      {current.readable ? (
        <HistorySessionDetail session={current.session} />
      ) : (
        <UnreadableHistoryDetail
          details={current.details}
          unknownStatus={current.unknownStatus}
        />
      )}
      <DeleteHistoryEntrySection
        db={db}
        id={id}
        readable={current.readable}
        onDeleted={() => {
          markHistoryEntryDeleted();
          leave();
        }}
        onNotFound={() => setMissing(true)}
      />
    </>
  );
}
