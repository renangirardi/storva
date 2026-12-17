import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionEdit } from "@/lib/domain/applySessionEdit";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  holdStore,
  putRawRecord,
  readRawDatabase,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import { createSessionEditor } from "./createSessionEditor";
import { storeSessionEdit } from "./editWorkoutSession";

// session-scroll-to-next-exercise, open question 7: `act` reports what its
// own write stored, and only that.
const DATABASE_NAME = "storva-session-editor-stored-test";
const STORE = "workout_sessions";
const databases = testDatabaseFactory(DATABASE_NAME);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await releaseHeldStores();
  await databases.dispose();
});

async function setUp() {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const editor = createSessionEditor(db, seeded.session);
  const exerciseId = seeded.bench.id;
  const markDone: SessionEdit = {
    type: "exercise-done",
    exerciseId,
    done: true,
  };
  const stored = async () =>
    (
      (await readRawDatabase(DATABASE_NAME)).stores[
        STORE
      ] as InProgressSession[]
    ).find((record) => record.id === seeded.session.id);
  /** Every save and action made so far has run. */
  const settle = () => editor.prepareFinish();
  return { db, ...seeded, editor, exerciseId, markDone, stored, settle };
}

describe("act's onStored (session-scroll-to-next-exercise)", () => {
  it("gets the exercises as written when the action's write stored the edit", async () => {
    const { editor, markDone, stored, settle } = await setUp();
    const onStored = vi.fn();

    editor.act(markDone, onStored);
    await settle();

    expect(onStored).toHaveBeenCalledTimes(1);
    const [exercises] = onStored.mock.calls[0];
    expect(exercises).toEqual((await stored())!.exercises);
    expect(exercises[0].done).toBe(true);
  });

  it("is called after the snapshot already shows the failure cleared", async () => {
    const { editor, markDone, settle } = await setUp();
    let failing = true;
    spyOnStore(STORE, "put", () => failing);
    editor.act(markDone);
    await settle();
    expect(editor.getSnapshot().saveFailed).toBe("screen");
    failing = false;
    const seen: unknown[] = [];

    editor.act(markDone, () => seen.push(editor.getSnapshot().saveFailed));
    await settle();

    expect(seen).toEqual([null]);
  });

  it("is not called when the write throws (criterion 10)", async () => {
    const { editor, markDone, stored, settle } = await setUp();
    spyOnStore(STORE, "put", () => true);
    const onStored = vi.fn();

    editor.act(markDone, onStored);
    await settle();

    expect(onStored).not.toHaveBeenCalled();
    expect((await stored())!.exercises[0].done).toBe(false);
    expect(editor.getSnapshot().saveFailed).toBe("screen");
  });

  it("is not called when a pending draft fails to save first (criterion 11)", async () => {
    const { editor, exerciseId, session, markDone, stored, settle } =
      await setUp();
    editor.typeText({
      kind: "load",
      exerciseId,
      setId: session.exercises[0].sets[1].id,
      text: "120",
    });
    spyOnStore(STORE, "put", () => true);
    const onStored = vi.fn();

    editor.act(markDone, onStored);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    await settle().catch(() => {});

    expect(onStored).not.toHaveBeenCalled();
    expect((await stored())!.exercises[0].done).toBe(false);
  });

  it("is not called when another window finished the session (criterion 12)", async () => {
    const { editor, session, markDone, settle } = await setUp();
    await putRawRecord(DATABASE_NAME, STORE, {
      ...session,
      status: "finished",
      finishedAt: session.startedAt + 1000,
      finishedBy: "user",
    });
    const onStored = vi.fn();

    editor.act(markDone, onStored);
    await settle();

    expect(onStored).not.toHaveBeenCalled();
    expect(editor.getSnapshot().changeRefused).toBe(true);
  });

  it("is not called for an edit that no longer applies (unchanged)", async () => {
    const { editor, exerciseId, settle } = await setUp();
    const onStored = vi.fn();

    editor.act(
      { type: "set-done", exerciseId, setId: "no-such-set", done: true },
      onStored,
    );
    await settle();

    expect(onStored).not.toHaveBeenCalled();
    expect(editor.getSnapshot().saveFailed).toBeNull();
  });

  it("is not called once the session was discarded", async () => {
    const { editor, markDone } = await setUp();
    expect(await editor.discard()).toBe(true);
    const onStored = vi.fn();

    editor.act(markDone, onStored);
    await editor.prepareFinish().catch(() => {});

    expect(onStored).not.toHaveBeenCalled();
  });

  it("is not called, and nothing is written, when a discard starts right after the press", async () => {
    const { editor, markDone } = await setUp();
    const puts = spyOnStore(STORE, "put");
    const reads = spyOnStore(STORE, "get");
    const hold = await holdStore(DATABASE_NAME, STORE);
    // A read ahead of the press keeps the queue waiting on the held store.
    let aheadDone = false;
    const ahead = editor.prepareFinish().finally(() => {
      aheadDone = true;
    });
    const onStored = vi.fn();
    editor.act(markDone, onStored);
    await new Promise((resolve) => setTimeout(resolve, 0));
    // The press is queued and has started nothing: no microtask count matters.
    expect(aheadDone).toBe(false);
    expect(puts.calls).toBe(0);
    const readsBefore = reads.calls;

    const discarded = editor.discard();
    await hold.release();
    expect(await discarded).toBe(true);
    await ahead;
    // Queued behind the action, so the action has run by the time it settles.
    await editor.prepareFinish();

    expect(puts.calls).toBe(0);
    // Only the discard read the session: the action never began its write.
    expect(reads.calls - readsBefore).toBe(1);
    expect(onStored).not.toHaveBeenCalled();
    expect(editor.getSnapshot().saveFailed).toBeNull();
  });

  it.each([
    ["stored", () => false],
    ["threw", () => true],
  ])(
    "is not called when a discard started while the action's write %s",
    async (_label, fails) => {
      const { editor, markDone } = await setUp();
      const puts = spyOnStore(STORE, "put", fails);
      const hold = await holdStore(DATABASE_NAME, STORE);
      const onStored = vi.fn();
      editor.act(markDone, onStored);
      // Let the action reach its write, which waits on the held store.
      await new Promise((resolve) => setTimeout(resolve, 0));
      const discarded = editor.discard();

      await hold.release();
      expect(await discarded).toBe(true);
      await vi.waitFor(() => expect(puts.calls).toBe(1));
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(onStored).not.toHaveBeenCalled();
      expect(editor.getSnapshot()).toMatchObject({
        saveFailed: null,
        changeRefused: false,
      });
      expect(vi.mocked(console.error)).not.toHaveBeenCalled();
    },
  );

  it("calls each queued action's own listener once, in order, for two quick taps (edge case)", async () => {
    const { editor, markDone, settle } = await setUp();
    const hold = await holdStore(DATABASE_NAME, STORE);
    const order: string[] = [];
    editor.act(markDone, () => order.push("first"));
    editor.act(markDone, () => order.push("second"));

    await hold.release();
    await settle();

    // Scrolling once is the screen's job (useScrollToNextExercise).
    expect(order).toEqual(["first", "second"]);
  });
});

describe("storeSessionEdit", () => {
  it("returns the exercises it wrote", async () => {
    const { db, session, markDone, stored } = await setUp();

    const result = await storeSessionEdit(db, session.id, markDone);

    expect(result).toEqual({
      status: "saved",
      exercises: (await stored())!.exercises,
    });
  });

  it("returns not-in-progress for a missing session, writing nothing", async () => {
    const { db, markDone } = await setUp();
    const puts = spyOnStore(STORE, "put");

    expect(await storeSessionEdit(db, "missing", markDone)).toEqual({
      status: "not-in-progress",
    });
    expect(puts.calls).toBe(0);
  });
});
