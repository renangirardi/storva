"use client";

import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  UNREADABLE_MUSCLE_GROUP_TEXT,
  unreadableMuscleGroupDeleteLabel,
  type UnreadableMuscleGroup,
} from "@/lib/domain/classifyMuscleGroupRecord";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { listStyle, sectionTitleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import UnreadableMuscleGroupItem from "./UnreadableMuscleGroupItem";

export interface UnreadableMuscleGroupsSectionProps {
  db: StorvaDatabase;
  groups: readonly UnreadableMuscleGroup[];
  /** Id of the heading, which takes focus after a delete. */
  headingId: string;
  /** Called with the `recordKeyId` of an item that is leaving the list. */
  onGone: (id: string) => void;
}

/** `Unreadable muscle groups` on `/settings/muscle-groups`. */
export default function UnreadableMuscleGroupsSection({
  db,
  groups,
  headingId,
  onGone,
}: UnreadableMuscleGroupsSectionProps) {
  return (
    <section aria-labelledby={headingId} style={{ marginBottom: spacing.md }}>
      <h2 id={headingId} tabIndex={-1} style={sectionTitleStyle}>
        {UNREADABLE_MUSCLE_GROUP_TEXT.sectionTitle}
      </h2>
      <ul style={listStyle}>
        {groups.map((group, index) => {
          const id = recordKeyId(group.key);
          return (
            <UnreadableMuscleGroupItem
              key={id}
              db={db}
              group={group}
              deleteLabel={unreadableMuscleGroupDeleteLabel(
                index + 1,
                groups.length,
              )}
              onGone={() => onGone(id)}
            />
          );
        })}
      </ul>
    </section>
  );
}
