"use client";

import { useId, type RefObject } from "react";
import { useMuscleGroupAdd } from "@/hooks/useMuscleGroupAdd";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { alertBoxStyle, primaryButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";
import TextField from "./TextField";

export interface MuscleGroupAddFormProps {
  db: StorvaDatabase;
  /** The name field, so the screen can focus it after a delete. */
  inputRef: RefObject<HTMLInputElement | null>;
}

/** `New muscle group` and `Add`. Enter submits. */
export default function MuscleGroupAddForm({
  db,
  inputRef,
}: MuscleGroupAddFormProps) {
  const fieldId = useId();
  const form = useMuscleGroupAdd(db, inputRef);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
      style={{ marginBottom: spacing.lg }}
    >
      <TextField
        id={fieldId}
        label="New muscle group"
        value={form.name}
        onChange={form.setName}
        error={form.error}
        inputRef={inputRef}
      />
      {form.failure && (
        <p role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.md }}>
          {form.failure}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={form.busy ? true : undefined}
        style={primaryButtonStyle}
      >
        <Icon name="add" />
        Add
      </button>
    </form>
  );
}
