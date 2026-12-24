"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { useFocusAfterRemoval } from "@/hooks/useFocusAfterRemoval";
import type { MuscleGroupLibrary as Library } from "@/lib/db/listMuscleGroups";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { UNREADABLE_MUSCLE_GROUP_TEXT } from "@/lib/domain/classifyMuscleGroupRecord";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { listStyle } from "@/styles/controls";
import MuscleGroupAddForm from "./MuscleGroupAddForm";
import MuscleGroupRow from "./MuscleGroupRow";
import UnreadableMuscleGroupsSection from "./UnreadableMuscleGroupsSection";

export interface MuscleGroupLibraryProps {
  db: StorvaDatabase;
  library: Library;
}

/** The loaded groups: the unreadable ones, the add form, then the rest. */
export default function MuscleGroupLibrary({
  db,
  library: { readable, unreadable },
}: MuscleGroupLibraryProps) {
  const headingId = useId();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const addFieldRef = useRef<HTMLInputElement | null>(null);
  const presentIds = useMemo(
    () => unreadable.map(({ key }) => recordKeyId(key)),
    [unreadable],
  );
  // After a delete: the section's heading, or else `New muscle group`.
  const targetIds = useMemo(() => [headingId], [headingId]);
  const addField = useCallback(() => addFieldRef.current, []);
  const onGone = useFocusAfterRemoval(presentIds, targetIds, addField);

  return (
    <>
      {unreadable.length > 0 && (
        <UnreadableMuscleGroupsSection
          db={db}
          groups={unreadable}
          headingId={headingId}
          onGone={onGone}
        />
      )}
      <MuscleGroupAddForm db={db} inputRef={addFieldRef} />
      {readable.length === 0 ? (
        <p style={{ margin: 0 }}>
          {unreadable.length > 0
            ? UNREADABLE_MUSCLE_GROUP_TEXT.noOthers
            : "No muscle groups yet."}
        </p>
      ) : (
        <ul style={listStyle}>
          {readable.map((group) => (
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
