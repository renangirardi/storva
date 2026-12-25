"use client";

import { useEffect, useId, useRef } from "react";
import { useMuscleGroupRename } from "@/hooks/useMuscleGroupRename";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import {
  actionRowStyle,
  alertBoxStyle,
  secondaryButtonStyle,
} from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";
import SaveButton from "./SaveButton";
import TextField from "./TextField";

export interface MuscleGroupRenameFormProps {
  db: StorvaDatabase;
  group: MuscleGroup;
  /** Called after `Save` succeeds or on `Cancel` / Escape. */
  onClose: () => void;
}

/** The inline rename of one row: a `Name` field with `Save` and `Cancel`. */
export default function MuscleGroupRenameForm({
  db,
  group,
  onClose,
}: MuscleGroupRenameFormProps) {
  const fieldId = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const form = useMuscleGroupRename(db, group, onClose);

  useEffect(() => fieldRef.current?.focus(), []);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.save();
      }}
    >
      <TextField
        id={fieldId}
        label="Name"
        value={form.name}
        onChange={form.setName}
        error={form.error}
        inputRef={fieldRef}
        onKeyDown={(event) => event.key === "Escape" && onClose()}
      />
      {form.alert && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
          {form.alert}
        </p>
      )}
      <div style={actionRowStyle}>
        <SaveButton busy={form.busy} />
        <button
          type="button"
          onClick={form.busy ? undefined : onClose}
          aria-disabled={form.busy ? true : undefined}
          style={secondaryButtonStyle}
        >
          <Icon name="discard" />
          Cancel
        </button>
      </div>
    </form>
  );
}
