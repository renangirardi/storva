"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { markHistoryEntryDeleted } from "@/hooks/useHistoryDeletedNotice";
import { useHistoryEntry } from "@/hooks/useHistoryEntry";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { colors } from "@/styles/tokens";
import DeleteHistoryEntrySection from "./DeleteHistoryEntrySection";
import HistorySessionDetail from "./HistorySessionDetail";
import UnreadableHistoryDetail from "./UnreadableHistoryDetail";

/** `/history/entry?id=`: one past workout (workout-history scope 4-6, 9). */
export default function HistoryEntryScreen() {
  const { db } = useAppShell();
  const router = useRouter();
  const id = useSearchParams().get("id");
  const entry = useHistoryEntry(db, id);
  // Set once this screen deleted the record, so the live query seeing it gone
  // does not flash the not-found message on the way to `/history`.
  const [leaving, setLeaving] = useState(false);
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
        <UnreadableHistoryDetail details={current.details} />
      )}
      <DeleteHistoryEntrySection
        db={db}
        id={id}
        onDeleted={() => {
          setLeaving(true);
          markHistoryEntryDeleted();
          router.push("/history");
        }}
        onNotFound={() => setMissing(true)}
      />
    </>
  );
}
