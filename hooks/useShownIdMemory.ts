"use client";

import { useState } from "react";

/**
 * What the screen remembers about the id it shows; both are dropped when the id
 * changes. `formOpen` marks that the form has been open for it. `markMissing`
 * records a write that found the stored record gone, or of another kind.
 */
export function useShownIdMemory(
  id: string | null,
  formOpen: boolean,
  damaged: boolean,
) {
  const [formId, setFormId] = useState<string | null>(null);
  const [missingId, setMissingId] = useState<string | null>(null);

  const nextFormId = formOpen || formId === id ? id : null;
  if (formId !== nextFormId) {
    setFormId(nextFormId);
  }
  // Not dropped by a readable live read: the one catching up with a kind change
  // may come after the save. Damage drops it, so a repair brings the form back.
  if (missingId !== null && (missingId !== id || damaged)) {
    setMissingId(null);
  }

  return {
    replacedForm: formId !== null && formId === id,
    missingOnSave: missingId !== null && missingId === id,
    markMissing: setMissingId,
  };
}
