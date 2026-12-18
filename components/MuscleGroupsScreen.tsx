"use client";

import { useRef, useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useMuscleGroupList } from "@/hooks/useMuscleGroupList";
import { colors, spacing } from "@/styles/tokens";
import MuscleGroupAddForm from "./MuscleGroupAddForm";
import MuscleGroupRow from "./MuscleGroupRow";

const listStyle = {
  display: "flex",
  flexDirection: "column",
  gap: spacing.sm,
  margin: 0,
  padding: 0,
  listStyle: "none",
} as const;

/** `/settings/muscle-groups`: add form, then the live list. */
export default function MuscleGroupsScreen() {
  const { db } = useAppShell();
  const groups = useMuscleGroupList(db);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const addFieldRef = useRef<HTMLInputElement | null>(null);

  if (!db) {
    return null;
  }
  if (groups.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your muscle groups. Reload storva to try again."}
      </p>
    );
  }
  if (groups.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }

  return (
    <>
      <MuscleGroupAddForm db={db} inputRef={addFieldRef} />
      {groups.value.length === 0 ? (
        <p style={{ margin: 0 }}>No muscle groups yet.</p>
      ) : (
        <ul style={listStyle}>
          {groups.value.map((group) => (
            <MuscleGroupRow
              key={group.id}
              db={db}
              group={group}
              renaming={renamingId === group.id}
              onStartRename={() => setRenamingId(group.id)}
              onStopRename={() => setRenamingId(null)}
              afterDeleteFocusRef={addFieldRef}
            />
          ))}
        </ul>
      )}
    </>
  );
}
