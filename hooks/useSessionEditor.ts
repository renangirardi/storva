"use client";

import { useState, useSyncExternalStore } from "react";
import {
  createSessionEditor,
  type SessionEditor,
  type SessionEditorSnapshot,
} from "@/lib/db/createSessionEditor";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { InProgressSession } from "@/lib/domain/workoutSession";

const subscribeToNothing = () => () => undefined;
const getNothing = () => null;

export interface ShownSessionEditor {
  editor: SessionEditor;
  snapshot: SessionEditorSnapshot;
}

/**
 * The editor of the session in progress, or of the last one shown once it has
 * ended. A session that starts, or comes back after an end, gets a new editor
 * with no state of the previous one.
 */
export function useSessionEditor(
  db: StorvaDatabase | null,
  current: InProgressSession | undefined,
): ShownSessionEditor | null {
  const [shown, setShown] = useState<{
    editor: SessionEditor;
    /** The database no longer has it in progress. */
    gone: boolean;
  } | null>(null);

  if (db && current) {
    if (!shown || shown.gone || shown.editor.sessionId !== current.id) {
      setShown({ editor: createSessionEditor(db, current), gone: false });
    }
  } else if (shown && !shown.gone) {
    setShown({ ...shown, gone: true });
  }

  const editor = shown?.editor;
  const snapshot = useSyncExternalStore(
    editor?.subscribe ?? subscribeToNothing,
    editor?.getSnapshot ?? getNothing,
    getNothing,
  );
  return editor && snapshot ? { editor, snapshot } : null;
}
