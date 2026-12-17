import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionEdit } from "@/lib/domain/applySessionEdit";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  deleteRawRecord,
  holdStore,
  putRawRecord,
  readRawDatabase,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  loadSet,
  SAME_DAY,
  secondLoad,
  seedPushDaySession,
  withEntry,
} from "@/testing/sessionFixtures";
import { createSessionEditor, type SessionEditor } from "./createSessionEditor";
import { editWorkoutSession } from "./editWorkoutSession";

const DATABASE_NAME = "storva-session-editor-test";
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

async function setUp(
  change: (session: InProgressSession) => InProgressSession = (s) => s,
) {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = change(seeded.session);
  await db.workoutSessions.put(session);
  const editor = createSessionEditor(db, session);
  const exerciseId = seeded.bench.id;
  const typeLoad = (text: string, index = 0) =>
    editor.typeText({
      kind: "load",
      exerciseId,
      setId: session.exercises[0].sets[index].id,
      text,
    });
  return {
    db,
    ...seeded,
    session,
    editor,
    exerciseId,
    load2Key: `load-${session.exercises[0].sets[1]?.id}`,
    loadKey: `load-${session.exercises[0].sets[0].id}`,
    typeLoad,
    stored: () => storedSession(session.id),
    sync: async () => editor.sync(await storedSession(session.id)),
  };
}

const doneSet = (s: InProgressSession) =>
  withEntry(s, 0, { sets: [loadSet(10, 10), loadSet(10, 10, false)] });

async function storedSession(id: string): Promise<InProgressSession> {
  const { stores } = await readRawDatabase(DATABASE_NAME);
  return (stores[STORE] as InProgressSession[]).find(
    (record) => record.id === id,
  )!;
}

/** Every save and action made so far has run: `prepareFinish` is queued. */
async function settle(editor: SessionEditor) {
  await editor.prepareFinish();
}

/** Like `settle`, without being a save point itself. */
async function allSaved(editor: SessionEditor) {
  await vi.waitFor(() =>
    expect(editor.getSnapshot().hasUnsavedDraft).toBe(false),
  );
}

function errorLines(): unknown[] {
  return vi
    .mocked(console.error)
    .mock.calls.map(([line]) => JSON.parse(String(line)).message);
}

// Not `{}`: toMatchObject would accept any drafts.
const NO_DRAFTS = expect.toSatisfy(
  (drafts: object) => Object.keys(drafts).length === 0,
);
const SAVE_LOG = "Saving a workout session change failed";
const FINISH_LOG = "Finishing a workout session failed";

describe("save points (criterion 5a)", () => {
  it("writes nothing while typing, then once on leaving the field", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    const puts = spyOnStore(STORE, "put");
    typeLoad("1", 1);
    typeLoad("12", 1);
    typeLoad("120", 1);
    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "120" });
    expect(puts.calls).toBe(0);

    editor.leaveField(load2Key);
    await allSaved(editor);

    expect(puts.calls).toBe(1);
    expect(secondLoad(await stored())).toBe(120);
  });

  it("writes nothing on leaving a field with no draft", async () => {
    const { editor, load2Key, typeLoad } = await setUp();
    typeLoad("12");
    const puts = spyOnStore(STORE, "put");

    editor.leaveField(load2Key);
    // A write started by now would be ahead of this read.
    await readRawDatabase(DATABASE_NAME);

    expect(puts.calls).toBe(0);
    expect(editor.getSnapshot().hasUnsavedDraft).toBe(true);
  });

  it("saves every valid draft of the session, and no invalid one", async () => {
    const { editor, typeLoad, load2Key, loadKey, session, stored } =
      await setUp();
    typeLoad("12");
    typeLoad("abc", 1);

    editor.leaveField(load2Key);
    await allSaved(editor);

    const entry = (await stored()).exercises[0];
    expect(entry.sets[0]).toMatchObject({ loadKg: 12 });
    expect(entry.sets[1]).toEqual(session.exercises[0].sets[1]);
    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "abc" });
    expect(editor.getSnapshot().errors[load2Key]).toBeDefined();
    expect(editor.getSnapshot().errors[loadKey]).toBeUndefined();
  });

  it("writes a text once for the blur and the tap that caused it", async () => {
    const { editor, typeLoad, load2Key, exerciseId, stored } = await setUp();
    const puts = spyOnStore(STORE, "put");
    typeLoad("120", 1);

    editor.leaveField(load2Key);
    editor.act({ type: "exercise-done", exerciseId, done: true });
    await settle(editor);

    // The text and the action.
    expect(puts.calls).toBe(2);
    expect((await stored()).exercises[0]).toMatchObject({
      sets: [{}, { loadKg: 120 }, {}],
      done: true,
    });
  });

  it("stores a background save once and writes nothing more when the field is left (5b)", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    const puts = spyOnStore(STORE, "put");
    typeLoad("120", 1);

    editor.saveDrafts();
    await allSaved(editor);
    // Point 5: the text stays until the field is left.
    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "120" });
    editor.sync(await stored());
    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "120" });
    editor.leaveField(load2Key);
    await allSaved(editor);

    expect(puts.calls).toBe(1);
    expect(editor.getSnapshot().drafts).toEqual({});
  });

  it("stores a partial value on going to the background, then the rest", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    typeLoad("1", 1);
    editor.saveDrafts();
    await allSaved(editor);
    expect(secondLoad(await stored())).toBe(1);

    typeLoad("12", 1);
    editor.leaveField(load2Key);
    await allSaved(editor);

    expect(secondLoad(await stored())).toBe(12);
  });

  it("keeps showing a left field's text until the session shown has it", async () => {
    const { editor, typeLoad, load2Key, sync } = await setUp();
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await allSaved(editor);

    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "120" });
    await sync();
    expect(editor.getSnapshot().drafts).toEqual({});
  });
});

describe("ordering", () => {
  it("writes the text as of the blur when more is typed before the queue gets there (point 4)", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    const hold = await holdStore(DATABASE_NAME, STORE);
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    typeLoad("130", 1);
    await hold.release();
    await vi.waitFor(async () => expect(secondLoad(await stored())).toBe(120));

    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "130" });
    expect(editor.getSnapshot().hasUnsavedDraft).toBe(true);
    editor.leaveField(load2Key);
    await allSaved(editor);
    expect(secondLoad(await stored())).toBe(130);
  });

  it("keeps an invalid text typed while the older text was being saved", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    const hold = await holdStore(DATABASE_NAME, STORE);
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    typeLoad("abc", 1);
    await hold.release();
    await settle(editor);

    expect(secondLoad(await stored())).toBe(120);
    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "abc" });
  });

  it("runs actions in the order they were made", async () => {
    const { editor, exerciseId, typeLoad, stored } = await setUp((s) =>
      withEntry(s, 0, { sets: [loadSet(10, 10)] }),
    );
    typeLoad("12");
    editor.act({ type: "add-set", exerciseId });
    editor.act({ type: "add-set", exerciseId });
    editor.act({ type: "remove-last-set", exerciseId });
    await settle(editor);

    expect((await stored()).exercises[0].sets).toMatchObject([
      { loadKg: 12 },
      { loadKg: 12 },
    ]);
  });

  it("writes a text again when it is retyped after another window changed the value", async () => {
    const { db, session, editor, typeLoad, load2Key, exerciseId, stored } =
      await setUp();
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await allSaved(editor);
    await editWorkoutSession(db, session.id, {
      type: "load",
      exerciseId,
      setId: session.exercises[0].sets[1].id,
      loadKg: 45,
    });

    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await allSaved(editor);

    expect(secondLoad(await stored())).toBe(120);
  });

  it("keeps both values when two editors change different fields of one session", async () => {
    const { db, session, editor, typeLoad, load2Key, loadKey, stored } =
      await setUp();
    const other = createSessionEditor(db, session);
    typeLoad("120", 1);
    other.typeText({
      kind: "load",
      exerciseId: session.exercises[0].exerciseId,
      setId: session.exercises[0].sets[0].id,
      text: "12",
    });

    editor.leaveField(load2Key);
    other.leaveField(loadKey);
    await Promise.all([settle(editor), settle(other)]);

    expect((await stored()).exercises[0]).toMatchObject({
      sets: [{ loadKg: 12 }, { loadKg: 120 }, {}],
    });
  });
});

describe("failed saves (criterion 5d)", () => {
  it("keeps the text after the blur, says so and logs one line", async () => {
    const { editor, typeLoad, load2Key, session, stored } = await setUp();
    const puts = spyOnStore(STORE, "put", () => true);
    typeLoad("120", 1);

    editor.leaveField(load2Key);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );

    expect(puts.failures).toBe(1);
    expect(errorLines()).toEqual([SAVE_LOG]);
    expect(editor.getSnapshot().drafts[load2Key]).toEqual({ text: "120" });
    expect(secondLoad(await stored())).toBe(secondLoad(session));
  });

  it.each<[string, (e: SessionEditor, id: string, key: string) => unknown]>([
    ["leaving another edited field", (e, _id, key) => e.leaveField(key)],
    ["an action", (e, id) => e.act({ type: "add-set", exerciseId: id })],
    ["the background", (e) => e.saveDrafts()],
    ["Finish", (e) => e.prepareFinish()],
    ["confirming Finish", (e) => e.confirmFinish(() => SAME_DAY)],
    ["leaving the screen", (e) => e.leaveScreen()],
  ])("is retried by %s", async (_label, savePoint) => {
    const { editor, typeLoad, loadKey, load2Key, exerciseId, stored } =
      await setUp(doneSet);
    let failing = true;
    const puts = spyOnStore(STORE, "put", () => failing);
    typeLoad("12");
    editor.leaveField(loadKey);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    expect(puts.failures).toBe(1);
    failing = false;
    if (_label.startsWith("leaving another")) {
      typeLoad("120", 1);
    }

    savePoint(editor, exerciseId, load2Key);

    await vi.waitFor(async () =>
      expect((await stored()).exercises[0].sets[0]).toMatchObject({
        loadKg: 12,
      }),
    );
    await vi.waitFor(() => expect(editor.getSnapshot().saveFailed).toBeNull());
  });

  it("keeps the message until every failed field is saved", async () => {
    const { editor, typeLoad, load2Key } = await setUp();
    let failing = (record: InProgressSession) => !!record;
    const puts = spyOnStore(STORE, "put", (record) => failing(record));
    typeLoad("120", 1);
    typeLoad("12");
    editor.leaveField(load2Key);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    expect(puts.failures).toBe(2);

    failing = (record) => secondLoad(record) === 120;
    await settle(editor);
    expect(editor.getSnapshot().saveFailed).toBe("finish");
    expect(
      (await storedSession(editor.sessionId)).exercises[0].sets[0],
    ).toMatchObject({ loadKg: 12 });

    failing = () => false;
    await settle(editor);
    expect(editor.getSnapshot().saveFailed).toBeNull();
  });

  it("keeps the message while a failed field is retyped validly, and drops it for an invalid text", async () => {
    const { editor, typeLoad, load2Key } = await setUp();
    spyOnStore(STORE, "put", () => true);
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );

    typeLoad("130", 1);
    expect(editor.getSnapshot().saveFailed).toBe("screen");
    typeLoad("abc", 1);
    expect(editor.getSnapshot().saveFailed).toBeNull();
    expect(editor.getSnapshot().errors[load2Key]).toBeDefined();
  });

  it("logs one line per failed attempt, not per field (point 8)", async () => {
    const { editor, typeLoad, load2Key } = await setUp();
    const puts = spyOnStore(STORE, "put", () => true);
    typeLoad("120", 1);
    typeLoad("12");

    editor.leaveField(load2Key);
    await vi.waitFor(() => expect(errorLines()).toEqual([SAVE_LOG]));
    await settle(editor);

    expect(puts.failures).toBe(4);
    expect(errorLines()).toEqual([SAVE_LOG, SAVE_LOG]);
  });

  it("drops a failed draft with its set, without a message (criterion 5h)", async () => {
    const { editor, typeLoad, session, load2Key, sync } = await setUp();
    spyOnStore(STORE, "put", () => true);
    typeLoad("12", 2);
    editor.saveDrafts();
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    vi.restoreAllMocks();
    await putRawRecord(
      DATABASE_NAME,
      STORE,
      withEntry(session, 0, {
        sets: session.exercises[0].sets.slice(0, 2),
      }) as never,
    );

    await sync();

    expect(editor.getSnapshot()).toMatchObject({
      saveFailed: null,
      drafts: NO_DRAFTS,
      hasUnsavedDraft: false,
    });
    expect(load2Key).toBeTruthy();
  });

  it("treats a draft whose set another window removed as gone, not failed", async () => {
    const { editor, typeLoad, session, stored } = await setUp(doneSet);
    const shorter = withEntry(session, 0, {
      sets: [session.exercises[0].sets[0]],
    });
    typeLoad("12", 1);
    // Not seen yet by this editor.
    await putRawRecord(DATABASE_NAME, STORE, { ...shorter });

    expect(await editor.prepareFinish()).toEqual({ status: "ready" });
    expect(editor.getSnapshot()).toMatchObject({
      saveFailed: null,
      drafts: NO_DRAFTS,
    });
    expect(await stored()).toEqual(shorter);
  });
});

describe("actions (criterion 5c)", () => {
  it("is stopped by a failed save, and says so", async () => {
    const { editor, typeLoad, exerciseId, stored } = await setUp();
    const puts = spyOnStore(
      STORE,
      "put",
      (record: InProgressSession) => secondLoad(record) === 120,
    );
    typeLoad("120", 1);

    editor.act({ type: "add-set", exerciseId });
    await settle(editor);

    expect(puts.failures).toBeGreaterThan(0);
    expect((await stored()).exercises[0].sets).toHaveLength(3);
    expect(editor.getSnapshot().saveFailed).not.toBeNull();
  });

  it("still says so when the failed text was replaced by an invalid one meanwhile", async () => {
    const { editor, typeLoad, load2Key, exerciseId } = await setUp();
    const hold = await holdStore(DATABASE_NAME, STORE);
    spyOnStore(STORE, "put", () => true);
    typeLoad("120", 1);
    editor.act({ type: "add-set", exerciseId });
    typeLoad("abc", 1);

    await hold.release();

    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    expect(editor.getSnapshot().drafts).toMatchObject({
      [load2Key]: { text: "abc" },
    });
  });

  it("shows and logs its own failure, until the next good write", async () => {
    const { editor, typeLoad, load2Key, exerciseId, stored } = await setUp();
    let failing = true;
    const puts = spyOnStore(STORE, "put", () => failing);
    editor.act({ type: "add-set", exerciseId });
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    expect(puts.failures).toBe(1);
    expect(errorLines()).toEqual([SAVE_LOG]);
    failing = false;

    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await vi.waitFor(() => expect(editor.getSnapshot().saveFailed).toBeNull());

    expect((await stored()).exercises[0].sets).toHaveLength(3);
  });

  it("a good action clears an earlier action's failure", async () => {
    const { editor, exerciseId } = await setUp();
    let failing = true;
    spyOnStore(STORE, "put", () => failing);
    editor.act({ type: "add-set", exerciseId });
    await vi.waitFor(() =>
      expect(editor.getSnapshot().saveFailed).toBe("screen"),
    );
    failing = false;

    editor.act({ type: "add-set", exerciseId });

    await vi.waitFor(() => expect(editor.getSnapshot().saveFailed).toBeNull());
  });

  it("ignores an edit that no longer applies", async () => {
    const { editor, exerciseId, stored, session } = await setUp();

    editor.act({ type: "set-done", exerciseId, setId: "gone", done: true });
    await settle(editor);

    expect(await stored()).toEqual(session);
    expect(editor.getSnapshot().saveFailed).toBeNull();
  });
});

describe("a session already ended (criterion 5g)", () => {
  const FINISHED = {
    status: "finished",
    finishedAt: "2026-11-30T21:00:00.000Z",
  };

  it.each<[string, (id: string, session: object) => Promise<void>]>([
    ["discarded", (id) => deleteRawRecord(DATABASE_NAME, STORE, id)],
    [
      "finished",
      (_id, session) =>
        putRawRecord(DATABASE_NAME, STORE, { ...session, ...FINISHED }),
    ],
  ])("refuses a save once %s, writing nothing", async (_label, end) => {
    const { editor, typeLoad, load2Key, session } = await setUp();
    typeLoad("120", 1);
    await end(session.id, session);
    const before = await readRawDatabase(DATABASE_NAME);

    editor.leaveField(load2Key);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().changeRefused).toBe(true),
    );

    expect(editor.getSnapshot()).toMatchObject({
      refused: true,
      changeRefused: true,
      saveFailed: null,
    });
    expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
    expect(errorLines()).toEqual([]);
  });

  it("refuses an action, and every save and action queued behind it", async () => {
    const { editor, typeLoad, load2Key, session, exerciseId } = await setUp();
    await deleteRawRecord(DATABASE_NAME, STORE, session.id);
    const gets = spyOnStore(STORE, "get");

    editor.act({ type: "add-set", exerciseId });
    editor.act({ type: "add-set", exerciseId });
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await vi.waitFor(() =>
      expect(editor.getSnapshot().changeRefused).toBe(true),
    );

    expect(editor.getSnapshot()).toMatchObject({
      refused: true,
      changeRefused: true,
      saveFailed: null,
    });
    // Only the first action reached the database.
    expect(gets.calls).toBe(1);
  });

  it("says nothing new about a change refused only by leaving", async () => {
    const { editor, typeLoad, session } = await setUp();
    typeLoad("120", 1);
    await deleteRawRecord(DATABASE_NAME, STORE, session.id);

    editor.leaveScreen();

    await vi.waitFor(() =>
      expect(editor.getSnapshot().changeRefused).toBe(true),
    );
    expect(editor.getSnapshot().refused).toBe(false);
  });
});

describe("leaving the screen (criterion 5e)", () => {
  it("saves valid drafts only", async () => {
    const { editor, typeLoad, stored } = await setUp();
    typeLoad("120", 1);
    typeLoad("abc");

    editor.leaveScreen();

    await vi.waitFor(async () => expect(secondLoad(await stored())).toBe(120));
    expect((await stored()).exercises[0].sets[0]).toMatchObject({ loadKg: 10 });
  });

  it("logs one line when the save fails", async () => {
    const { editor, typeLoad } = await setUp();
    const puts = spyOnStore(STORE, "put", () => true);
    typeLoad("120", 1);
    typeLoad("12");

    editor.leaveScreen();

    await vi.waitFor(() => expect(errorLines()).toEqual([SAVE_LOG]));
    expect(puts.failures).toBe(2);
  });

  it("starts its writes ahead of queued actions (point 7), which still apply", async () => {
    const { editor, typeLoad, exerciseId, stored } = await setUp();
    const hold = await holdStore(DATABASE_NAME, STORE);
    editor.act({ type: "add-set", exerciseId });
    editor.act({ type: "add-set", exerciseId });
    typeLoad("120", 1);
    editor.leaveScreen();

    await hold.release();

    await vi.waitFor(async () =>
      expect((await stored()).exercises[0].sets).toHaveLength(5),
    );
    expect(secondLoad(await stored())).toBe(120);
  });

  it("is not followed by an older text still in the queue", async () => {
    const { editor, typeLoad, load2Key, stored, exerciseId } = await setUp();
    const hold = await holdStore(DATABASE_NAME, STORE);
    editor.act({ type: "add-set", exerciseId });
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    typeLoad("130", 1);
    editor.leaveScreen();

    await hold.release();
    await settle(editor);

    expect((await stored()).exercises[0]).toMatchObject({
      sets: [{}, { loadKg: 130 }, {}, {}],
    });
  });

  // KNOWN DEFECT, reported: remove `.fails` when it is fixed. The leaving
  // save's text equals the value shown, so its draft is dropped, and the older
  // queued text no longer sees that a newer one was written.
  it.fails(
    "is not followed by an older queued text when the newer one is the value shown",
    async () => {
      const { editor, typeLoad, load2Key, stored, exerciseId } = await setUp();
      const hold = await holdStore(DATABASE_NAME, STORE);
      const action: SessionEdit = { type: "add-set", exerciseId };
      editor.act(action);
      editor.act(action);
      editor.act(action);
      typeLoad("120", 1);
      editor.leaveField(load2Key);
      typeLoad("10", 1);
      editor.leaveField(load2Key);
      editor.leaveScreen();

      await hold.release();
      await settle(editor);

      expect((await stored()).exercises[0].sets).toHaveLength(6);
      expect(secondLoad(await stored())).toBe(10);
    },
  );

  it("does nothing without drafts", async () => {
    const { editor, stored, session } = await setUp();
    const puts = spyOnStore(STORE, "put");

    editor.leaveScreen();
    await settle(editor);

    expect(puts.calls).toBe(0);
    expect(await stored()).toEqual(session);
  });
});

describe("prepareFinish (criteria 11 and 11a)", () => {
  it("saves drafts first, then is ready", async () => {
    const { editor, typeLoad, stored } = await setUp(doneSet);
    typeLoad("120", 1);

    expect(await editor.prepareFinish()).toEqual({ status: "ready" });
    expect(secondLoad(await stored())).toBe(120);
  });

  it("names the first invalid field after saving the valid ones", async () => {
    const { editor, typeLoad, loadKey, stored } = await setUp(doneSet);
    typeLoad("120", 1);
    typeLoad("abc");

    expect(await editor.prepareFinish()).toEqual({
      status: "invalid-field",
      key: loadKey,
    });
    expect(editor.getSnapshot().finishMessage).toBe(
      "Fix the highlighted fields before finishing.",
    );
    expect(secondLoad(await stored())).toBe(120);
  });

  it("uses the stored record, so a set done in another window counts", async () => {
    const { editor, session } = await setUp();
    await putRawRecord(DATABASE_NAME, STORE, { ...doneSet(session) });

    expect(await editor.prepareFinish()).toEqual({ status: "ready" });
  });

  it("says when no set is done, and clears that on the next try", async () => {
    const { editor, session } = await setUp();
    expect(await editor.prepareFinish()).toEqual({ status: "not-ready" });
    expect(editor.getSnapshot().finishMessage).toBe(
      "Mark at least one set done, or discard the workout.",
    );
    await putRawRecord(DATABASE_NAME, STORE, { ...doneSet(session) });

    await editor.prepareFinish();

    expect(editor.getSnapshot().finishMessage).toBeNull();
  });

  it("is refused at once on an ended session, with no change lost (point 2)", async () => {
    const { editor, session } = await setUp(doneSet);
    await deleteRawRecord(DATABASE_NAME, STORE, session.id);

    expect(await editor.prepareFinish()).toEqual({ status: "not-ready" });
    expect(editor.getSnapshot()).toMatchObject({
      refused: true,
      changeRefused: false,
    });
  });

  it("says it couldn't finish when the record can't be read", async () => {
    const { editor } = await setUp(doneSet);
    const gets = spyOnStore(STORE, "get", () => true);

    expect(await editor.prepareFinish()).toEqual({ status: "not-ready" });

    expect(gets.failures).toBe(1);
    expect(editor.getSnapshot().finishMessage).toBe(
      "Couldn't finish the workout. Try again.",
    );
    expect(errorLines()).toEqual([FINISH_LOG]);
  });

  it("shows a failed save next to Finish (criterion 11b)", async () => {
    const { editor, typeLoad, load2Key } = await setUp(doneSet);
    const puts = spyOnStore(STORE, "put", () => true);
    typeLoad("120", 1);

    expect(await editor.prepareFinish()).toEqual({ status: "not-ready" });

    expect(puts.failures).toBe(1);
    expect(editor.getSnapshot()).toMatchObject({
      saveFailed: "finish",
      drafts: { [load2Key]: {} },
    });
  });

  it("writes a draft once for two taps in a row, and both are ready", async () => {
    const { editor, typeLoad } = await setUp(doneSet);
    const puts = spyOnStore(STORE, "put");
    typeLoad("120", 1);

    expect(
      await Promise.all([editor.prepareFinish(), editor.prepareFinish()]),
    ).toEqual([{ status: "ready" }, { status: "ready" }]);
    expect(puts.calls).toBe(1);
  });
});

describe("confirmFinish (criteria 11b and 16)", () => {
  it("finishes with a draft that became pending meanwhile", async () => {
    const { db, editor, typeLoad, bench, stored } = await setUp(doneSet);
    await editor.prepareFinish();
    typeLoad("20");

    const result = await editor.confirmFinish(() => SAME_DAY);

    expect(result.status).toBe("finished");
    expect(await stored()).toMatchObject({
      status: "finished",
      finishedAt: SAME_DAY.toISOString(),
    });
    expect((await db.exercises.get(bench.id))?.measurement).toMatchObject({
      defaultLoadKg: 20,
    });
    expect(editor.getSnapshot().ending).toBe(true);
  });

  it("does not finish while a draft can't be saved", async () => {
    const { db, editor, typeLoad, bench, stored, session } =
      await setUp(doneSet);
    const puts = spyOnStore(STORE, "put", () => true);
    typeLoad("20");

    expect(await editor.confirmFinish(() => SAME_DAY)).toEqual({
      status: "not-finished",
    });

    expect(puts.failures).toBe(1);
    expect(await stored()).toEqual(session);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
    expect(editor.getSnapshot()).toMatchObject({
      saveFailed: "finish",
      ending: false,
    });
  });

  it("keeps the session and says so when the transaction fails", async () => {
    const { db, editor, bench, stored, session } = await setUp(doneSet);
    const puts = spyOnStore("exercises", "put", () => true);

    expect(await editor.confirmFinish(() => SAME_DAY)).toEqual({
      status: "not-finished",
    });

    expect(puts.failures).toBe(1);
    expect(editor.getSnapshot()).toMatchObject({
      finishMessage: "Couldn't finish the workout. Try again.",
      ending: false,
    });
    expect(errorLines()).toEqual([FINISH_LOG]);
    expect(await stored()).toEqual(session);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("is refused on an ended session, writing no exercise", async () => {
    const { editor, session } = await setUp(doneSet);
    const puts = spyOnStore("exercises", "put");
    await deleteRawRecord(DATABASE_NAME, STORE, session.id);

    expect(await editor.confirmFinish(() => SAME_DAY)).toEqual({
      status: "not-finished",
    });
    expect(editor.getSnapshot()).toMatchObject({
      refused: true,
      changeRefused: false,
      ending: false,
    });
    expect(puts.calls).toBe(0);
  });

  it("finishes once when confirmed twice", async () => {
    const { editor } = await setUp(doneSet);
    const puts = spyOnStore("exercises", "put");

    const results = await Promise.all([
      editor.confirmFinish(() => SAME_DAY),
      editor.confirmFinish(() => SAME_DAY),
    ]);

    expect(results.map(({ status }) => status)).toEqual([
      "finished",
      "not-finished",
    ]);
    expect(puts.calls).toBe(1);
    expect(editor.getSnapshot().refused).toBe(false);
  });

  it("is refused to the second of two editors, and finishes once", async () => {
    const { db, session, editor } = await setUp(doneSet);
    const other = createSessionEditor(db, session);

    const results = await Promise.all([
      editor.confirmFinish(() => SAME_DAY),
      other.confirmFinish(() => SAME_DAY),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([
      "finished",
      "not-finished",
    ]);
    expect([editor.getSnapshot().refused, other.getSnapshot().refused]).toEqual(
      results.map(({ status }) => status === "not-finished"),
    );
  });

  it("writes nothing after it finished", async () => {
    const { editor, typeLoad, load2Key, exerciseId, stored } =
      await setUp(doneSet);
    await editor.confirmFinish(() => SAME_DAY);
    const finished = await stored();

    typeLoad("120", 1);
    editor.leaveField(load2Key);
    editor.act({ type: "add-set", exerciseId });
    editor.leaveScreen();
    expect(await editor.prepareFinish()).toEqual({ status: "not-ready" });

    expect(await stored()).toEqual(finished);
    expect(editor.getSnapshot()).toMatchObject({
      refused: false,
      changeRefused: false,
      saveFailed: null,
    });
  });
});

describe("while this window ends the session (point 9)", () => {
  it("is ending until a finish that fails is over", async () => {
    const { editor } = await setUp(doneSet);
    const hold = await holdStore(DATABASE_NAME, STORE);
    spyOnStore("exercises", "put", () => true);
    const confirmed = editor.confirmFinish(() => SAME_DAY);
    await vi.waitFor(() => expect(editor.getSnapshot().ending).toBe(true));

    await hold.release();
    await confirmed;

    expect(editor.getSnapshot().ending).toBe(false);
  });
});

describe("discard (criterion 10a)", () => {
  it("deletes the record, drops drafts and saves nothing", async () => {
    const { editor, typeLoad, stored } = await setUp();
    typeLoad("120", 1);
    const puts = spyOnStore(STORE, "put");

    expect(await editor.discard()).toBe(true);
    editor.leaveScreen();
    await settle(editor);

    expect(puts.calls).toBe(0);
    expect(await stored()).toBeUndefined();
    expect(editor.getSnapshot()).toMatchObject({
      drafts: NO_DRAFTS,
      saveFailed: null,
      refused: false,
      changeRefused: false,
      ending: true,
    });
  });

  it.each([
    ["succeeds", () => false],
    ["fails", () => true],
  ])(
    "is not undone or followed by a message when a save under way %s",
    async (_label, fails) => {
      const { editor, typeLoad, load2Key, exerciseId, stored } = await setUp();
      const puts = spyOnStore(STORE, "put", fails);
      const hold = await holdStore(DATABASE_NAME, STORE);
      typeLoad("120", 1);
      editor.leaveField(load2Key);
      editor.act({ type: "add-set", exerciseId });
      // The save's transaction is created first, then the discard's.
      await Promise.resolve();
      await Promise.resolve();
      const discarded = editor.discard();

      await hold.release();

      expect(await discarded).toBe(true);
      await settle(editor);
      // The save really was under way, and the queued action never ran.
      expect(puts.calls).toBe(1);
      expect(await stored()).toBeUndefined();
      expect(editor.getSnapshot()).toMatchObject({
        saveFailed: null,
        refused: false,
        changeRefused: false,
      });
      expect(errorLines()).toEqual([]);
    },
  );

  it("keeps drafts when it fails (point 1), and a later save point stores them", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    typeLoad("120", 1);
    const deletes = spyOnStore(STORE, "delete", () => true);

    await expect(editor.discard()).rejects.toThrow();

    expect(deletes.failures).toBe(1);
    expect(editor.getSnapshot()).toMatchObject({
      drafts: { [load2Key]: { text: "120" } },
      ending: false,
    });
    editor.leaveField(load2Key);
    await allSaved(editor);
    expect(secondLoad(await stored())).toBe(120);
  });

  it("stores a draft whose save finished during a discard that failed", async () => {
    const { editor, typeLoad, load2Key, stored } = await setUp();
    const puts = spyOnStore(STORE, "put");
    spyOnStore(STORE, "delete", () => true);
    const hold = await holdStore(DATABASE_NAME, STORE);
    typeLoad("120", 1);
    editor.leaveField(load2Key);
    await Promise.resolve();
    await Promise.resolve();
    const discarded = editor.discard();
    await hold.release();
    await expect(discarded).rejects.toThrow();

    await settle(editor);

    // Written once: the next save point joins the attempt already made.
    expect(puts.calls).toBe(1);
    expect(secondLoad(await stored())).toBe(120);
    expect(editor.getSnapshot().hasUnsavedDraft).toBe(false);
  });

  // KNOWN DEFECT, reported: remove `.fails` when it is fixed.
  it.fails(
    "logs and shows a save that failed during a discard that failed too",
    async () => {
      const { editor, typeLoad, load2Key } = await setUp();
      spyOnStore(STORE, "put", () => true);
      spyOnStore(STORE, "delete", () => true);
      const hold = await holdStore(DATABASE_NAME, STORE);
      typeLoad("120", 1);
      editor.leaveField(load2Key);
      await Promise.resolve();
      await Promise.resolve();
      const discarded = editor.discard();
      await hold.release();
      await discarded.catch(() => undefined);

      await vi.waitFor(
        () => {
          expect(errorLines()).toEqual([SAVE_LOG]);
          expect(editor.getSnapshot().saveFailed).toBe("screen");
        },
        { timeout: 300 },
      );
    },
  );

  it("reports false when the session had already ended", async () => {
    const { editor, session, typeLoad } = await setUp();
    typeLoad("120", 1);
    await deleteRawRecord(DATABASE_NAME, STORE, session.id);

    expect(await editor.discard()).toBe(false);
    expect(editor.getSnapshot()).toMatchObject({
      drafts: NO_DRAFTS,
      ending: false,
    });
  });

  it("does not let a Finish that is already reading the record open", async () => {
    const { editor } = await setUp(doneSet);
    const hold = await holdStore(DATABASE_NAME, STORE);
    const get = vi.spyOn(IDBObjectStore.prototype, "get");
    const prepared = editor.prepareFinish();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    const discarded = editor.discard();
    await hold.release();

    expect(await discarded).toBe(true);
    expect(await prepared).toEqual({ status: "not-ready" });
  });

  it("does not let a Finish under way open once it has begun", async () => {
    const { editor } = await setUp(doneSet);
    const hold = await holdStore(DATABASE_NAME, STORE);
    const prepared = editor.prepareFinish();
    const discarded = editor.discard();
    await hold.release();

    expect(await discarded).toBe(true);
    expect(await prepared).toEqual({ status: "not-ready" });
    expect(editor.getSnapshot().refused).toBe(false);
  });
});

describe("subscribing", () => {
  it("tells listeners of each change, until they unsubscribe", async () => {
    const { editor, typeLoad } = await setUp();
    const listener = vi.fn();
    const unsubscribe = editor.subscribe(listener);

    typeLoad("1", 1);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    typeLoad("12", 1);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps one snapshot until something changes, also when the same session is delivered again", async () => {
    const { editor, session, typeLoad } = await setUp();
    const before = editor.getSnapshot();

    editor.sync(session);
    expect(editor.getSnapshot()).toBe(before);
    typeLoad("1", 1);
    expect(editor.getSnapshot()).not.toBe(before);
  });
});
