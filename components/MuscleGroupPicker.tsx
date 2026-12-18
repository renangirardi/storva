import Link from "next/link";
import type { CSSProperties } from "react";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { sortByName } from "@/lib/domain/sortByName";
import { fieldStyle, labelStyle, wrapTextStyle } from "@/styles/controls";
import { sizing, spacing } from "@/styles/tokens";
import FieldError from "./FieldError";

export interface MuscleGroupPickerProps {
  /** Prefix for the ids: `<id>-first` is where focus goes, `<id>-error` the message. */
  id: string;
  groups: readonly MuscleGroup[];
  checkedIds: readonly string[];
  onToggle: (groupId: string) => void;
  error?: string;
}

export function muscleGroupPickerFocusId(id: string): string {
  return `${id}-first`;
}

const MANAGE_PATH = "/settings/muscle-groups";

const checkboxRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: spacing.sm,
  minHeight: sizing.touchTarget,
  ...wrapTextStyle,
};

const manageLinkStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: sizing.touchTarget,
};

/** One checkbox per muscle group, A-Z, or a link to create some. */
export default function MuscleGroupPicker({
  id,
  groups,
  checkedIds,
  onToggle,
  error,
}: MuscleGroupPickerProps) {
  const errorId = `${id}-error`;
  return (
    <fieldset
      style={{ ...fieldStyle, border: "none", padding: 0, marginInline: 0 }}
    >
      <legend style={{ ...labelStyle, padding: 0 }}>Muscle groups</legend>
      {groups.length === 0 ? (
        <>
          <p style={{ margin: 0 }}>No muscle groups yet.</p>
          <Link
            id={muscleGroupPickerFocusId(id)}
            href={MANAGE_PATH}
            style={manageLinkStyle}
          >
            Manage muscle groups
          </Link>
        </>
      ) : (
        sortByName(groups).map((group, index) => (
          <label key={group.id} style={checkboxRowStyle}>
            <input
              id={index === 0 ? muscleGroupPickerFocusId(id) : undefined}
              type="checkbox"
              checked={checkedIds.includes(group.id)}
              onChange={() => onToggle(group.id)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              style={{ margin: 0, width: spacing.lg, height: spacing.lg }}
            />
            {group.name}
          </label>
        ))
      )}
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}
