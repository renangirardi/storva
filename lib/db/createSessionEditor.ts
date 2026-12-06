import type { SessionEdit } from "@/lib/domain/applySessionEdit";
import { checkFinishPreconditions } from "@/lib/domain/checkFinishPreconditions";
import type { EntryFinishOutcome } from "@/lib/domain/formatFinishSummaryLine";
import {
  sessionFieldOrder,
  type SessionFieldDraft,
  type SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import {
  draftErrors,
  draftsToSave,
  draftTexts,
  hasFailedDraft,
  withFieldLeft,
  withNewSession,
  withoutShownSaves,
  withSaveOutcome,
  withTypedDraft,
  type DraftToSave,
  type SessionDrafts,
} from "@/lib/domain/sessionDrafts";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import {
  SESSION_MESSAGES,
  type InProgressSession,
  type SessionExercise,
} from "@/lib/domain/workoutSession";
import { logEvent } from "@/lib/platform/logEvent";
import { createDraftAttempts } from "./createDraftAttempts";
import { discardWorkoutSession } from "./discardWorkoutSession";
import { storeSessionEdit } from "./editWorkoutSession";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { readInProgressSession } from "./readInProgressSession";
import type { StorvaDatabase } from "./storvaDatabase";

export interface SessionEditorSnapshot {
  /** The last version of the session this editor was shown. */
  session: InProgressSession;
  drafts: Readonly<Record<string, SessionFieldDraft>>;
  errors: Readonly<Record<string, ExerciseFieldError>>;
  /** Where `Couldn't save your last change.` is shown, if anywhere. */
  saveFailed: "screen" | "finish" | null;
  finishMessage: string | null;
  /** A save, action or finish found the session already ended. */
  refused: boolean;
  /** A change was lost because the session had already ended. */
  changeRefused: boolean;
  hasUnsavedDraft: boolean;
  /**
   * This window is finishing or discarding the session, or has. Its end is
   * then not news to show.
   */
  ending: boolean;
}

export type PrepareFinishResult =
  | { status: "ready" }
  | { status: "invalid-field"; key: string }
  | { status: "not-ready" };

export type ConfirmFinishResult =
  | { status: "finished"; outcomes: EntryFinishOutcome[] }
  | { status: "not-finished" };

export type StoredExercisesListener = (
  exercises: readonly SessionExercise[],
) => void;

export interface SessionEditor {
  readonly sessionId: string;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => SessionEditorSnapshot;
  /** The live query delivered the session again. */
  sync: (session: InProgressSession) => void;
  typeText: (input: SessionFieldInput) => void;
  leaveField: (key: string) => void;
  /**
   * Saves pending drafts, then writes the edit. Only when that write stores
   * it, `onStored` gets the exercises as written; the screen still learns of
   * them through `sync` (ADR 0005).
   */
  act: (edit: SessionEdit, onStored?: StoredExercisesListener) => void;
  saveDrafts: () => void;
  /** The screen is going; call before the next one checks expiry. */
  leaveScreen: () => void;
  prepareFinish: () => Promise<PrepareFinishResult>;
  confirmFinish: (now: () => Date) => Promise<ConfirmFinishResult>;
  /** `false` when there was nothing left to delete. Rejects on failure. */
  discard: () => Promise<boolean>;
}

function logFailure(message: string, error: unknown) {
  logEvent("error", message, {
    errorName: error instanceof Error ? error.name : "Error",
  });
}

const SAVE_FAILURE_LOG = "Saving a workout session change failed";
const FINISH_FAILURE_LOG = "Finishing a workout session failed";

/**
 * The drafts and pending writes of one open session (Feature Brief scope
 * items 7 and 8). Not React state, because a blur and the tap that caused it
 * run before the next render and both must see the latest text. One editor
 * belongs to one session, so nothing typed into it can reach another.
 */
export function createSessionEditor(
  db: StorvaDatabase,
  initial: InProgressSession,
): SessionEditor {
  const sessionId = initial.id;
  const listeners = new Set<() => void>();
  // A blur and the tap that caused it join one write of the same text.
  const attempts = createDraftAttempts(db, sessionId);
  let queue: Promise<unknown> = Promise.resolve();

  let session = initial;
  let drafts: SessionDrafts = {};
  let actionFailed = false;
  let failurePlace: "screen" | "finish" = "screen";
  let finishMessage: string | null = null;
  let refused = false;
  let changeRefused = false;
  let finishing = false;
  let discarding = false;
  let ended = false;
  let snapshot = buildSnapshot();

  function buildSnapshot(): SessionEditorSnapshot {
    return {
      session,
      drafts: draftTexts(drafts),
      errors: draftErrors(drafts),
      saveFailed: actionFailed || hasFailedDraft(drafts) ? failurePlace : null,
      finishMessage,
      refused,
      changeRefused,
      hasUnsavedDraft: draftsToSave(drafts, session).length > 0,
      ending: finishing || discarding || ended,
    };
  }

  function changed() {
    snapshot = buildSnapshot();
    listeners.forEach((listener) => listener());
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  }

  /** From here no write may start and no result may show. */
  function stopped(): boolean {
    return discarding || ended;
  }

  /** Whether everything was saved. */
  async function save(
    toSave: readonly DraftToSave[],
    place: "screen" | "finish" | "leaving",
  ): Promise<boolean> {
    let failed = false;
    let failure: unknown;

    async function saveOne(draft: DraftToSave) {
      const latest = drafts[draft.key]?.input;
      if (latest && latest !== draft.input && attempts.has(latest)) {
        // Leaving already wrote a newer text; this one must not follow it.
        return;
      }
      try {
        const { status } = await attempts.attempt(draft);
        if (stopped()) {
          return;
        }
        if (status === "not-in-progress") {
          // Leaving is not an edit made just now; only the loss is told.
          refused ||= place !== "leaving";
          changeRefused = true;
          return;
        }
        if (status === "saved") {
          actionFailed = false;
        }
        drafts = withSaveOutcome(
          drafts,
          draft,
          status === "saved" ? "saved" : "gone",
        );
      } catch (error) {
        failed = true;
        failure = error;
        if (!stopped()) {
          drafts = withSaveOutcome(drafts, draft, "failed");
        }
      }
    }

    // All started before the first await: IndexedDB runs transactions on one
    // store in the order they were created, so they stay ordered, and leaving
    // gets every one in ahead of the next screen's expiry check.
    await Promise.all(toSave.map(saveOne));
    if (failed && !stopped()) {
      logFailure(SAVE_FAILURE_LOG, failure);
      failurePlace = place === "finish" ? "finish" : "screen";
    }
    drafts = withoutShownSaves(drafts, session);
    changed();
    return !failed && !changeRefused && !stopped();
  }

  function enqueueSave(place: "screen" | "finish"): Promise<boolean> {
    // The drafts as they are at this tap or blur, not whatever is half typed
    // by the time the queue reaches it.
    const toSave = draftsToSave(drafts, session);
    return enqueue(async () => {
      if (stopped() || refused) {
        return false;
      }
      return toSave.length === 0 || save(toSave, place);
    });
  }

  /** For an action a failed save stopped, when no field shows the failure. */
  function showStopped(place: "screen" | "finish") {
    if (stopped() || refused) {
      return;
    }
    failurePlace = place;
    actionFailed ||= !hasFailedDraft(drafts);
    changed();
  }

  return {
    sessionId,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,

    sync(next) {
      if (next !== session) {
        session = next;
        drafts = withNewSession(drafts, next);
        changed();
      }
    },

    typeText(input) {
      drafts = withTypedDraft(drafts, input);
      changed();
    },

    leaveField(key) {
      // A text already stored, by going to the background, is no draft.
      const entry = drafts[key];
      const hadDraft = entry !== undefined && entry.status !== "saved";
      drafts = withFieldLeft(drafts, key);
      changed();
      if (hadDraft) {
        void enqueueSave("screen");
      }
    },

    saveDrafts() {
      void enqueueSave("screen");
    },

    act(edit, onStored) {
      const saved = enqueueSave("screen");
      void enqueue(async () => {
        if (!(await saved)) {
          showStopped("screen");
          return;
        }
        if (stopped()) {
          return;
        }
        let stored: readonly SessionExercise[] | null = null;
        try {
          const result = await storeSessionEdit(db, sessionId, edit);
          if (stopped()) {
            return;
          }
          if (result.status === "not-in-progress") {
            refused = true;
            changeRefused = true;
          } else if (result.status === "saved") {
            actionFailed = false;
            stored = result.exercises;
          }
        } catch (error) {
          if (stopped()) {
            return;
          }
          logFailure(SAVE_FAILURE_LOG, error);
          actionFailed = true;
          failurePlace = "screen";
        }
        changed();
        if (stored) {
          onStored?.(stored);
        }
      });
    },

    leaveScreen() {
      const toSave = draftsToSave(drafts, session);
      if (!stopped() && !refused && toSave.length > 0) {
        void save(toSave, "leaving");
      }
    },

    prepareFinish() {
      const saved = enqueueSave("finish");
      return enqueue<PrepareFinishResult>(async () => {
        finishMessage = null;
        if (!(await saved)) {
          showStopped("finish");
          return { status: "not-ready" };
        }
        try {
          const fresh = await readInProgressSession(db, sessionId);
          if (stopped()) {
            return { status: "not-ready" };
          }
          if (!fresh) {
            refused = true;
            return { status: "not-ready" };
          }
          const errors = draftErrors(drafts);
          const invalidKey = sessionFieldOrder(fresh).find(
            (key) => errors[key] !== undefined,
          );
          const precondition = checkFinishPreconditions(fresh, {
            hasInvalidField: invalidKey !== undefined,
          });
          if (precondition.ok) {
            return { status: "ready" };
          }
          finishMessage = precondition.message;
          return invalidKey === undefined
            ? { status: "not-ready" }
            : { status: "invalid-field", key: invalidKey };
        } catch (error) {
          logFailure(FINISH_FAILURE_LOG, error);
          finishMessage = SESSION_MESSAGES.finishFailed;
          return { status: "not-ready" };
        } finally {
          changed();
        }
      });
    },

    confirmFinish(now) {
      const saved = enqueueSave("finish");
      return enqueue<ConfirmFinishResult>(async () => {
        if (!(await saved)) {
          showStopped("finish");
          return { status: "not-finished" };
        }
        finishing = true;
        changed();
        try {
          const result = await finishWorkoutSession(db, sessionId, now());
          if (result.status === "finished") {
            ended = true;
            return result;
          }
          refused = true;
        } catch (error) {
          logFailure(FINISH_FAILURE_LOG, error);
          finishMessage = SESSION_MESSAGES.finishFailed;
        } finally {
          finishing = false;
          changed();
        }
        return { status: "not-finished" };
      });
    },

    async discard() {
      // Not queued: a discard never waits for a draft to save.
      discarding = true;
      changed();
      try {
        const { status } = await discardWorkoutSession(db, sessionId);
        drafts = {};
        ended = status === "discarded";
        return ended;
      } finally {
        discarding = false;
        changed();
      }
    },
  };
}
