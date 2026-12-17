import { afterEach, describe, expect, it, vi } from "vitest";
import type { SessionFieldInput } from "@/lib/domain/parseSessionField";
import type { DraftToSave } from "@/lib/domain/sessionDrafts";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import { createDraftAttempts } from "./createDraftAttempts";

// Extracted from createSessionEditor (ADR 0005) by
// session-scroll-to-next-exercise, with no change of behaviour.
const DATABASE_NAME = "storva-draft-attempts-test";
const STORE = "workout_sessions";
const databases = testDatabaseFactory(DATABASE_NAME);

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setUp() {
  const db = databases.open();
  const { session, bench } = await seedPushDaySession(db);
  const attempts = createDraftAttempts(db, session.id);
  const setId = session.exercises[0].sets[0].id;
  function loadDraft(loadKg: number): DraftToSave {
    const input: SessionFieldInput = {
      kind: "load",
      exerciseId: bench.id,
      setId,
      text: String(loadKg),
    };
    return {
      key: `load-${setId}`,
      input,
      edit: { type: "load", exerciseId: bench.id, setId, loadKg },
    };
  }
  const storedLoad = async () => {
    const stored = await db.workoutSessions.get(session.id);
    const set = stored?.exercises[0].sets[0];
    return set?.kind === "load" ? set.loadKg : undefined;
  };
  return { attempts, loadDraft, storedLoad };
}

describe("createDraftAttempts", () => {
  it("stores a draft and remembers its typed value", async () => {
    const { attempts, loadDraft, storedLoad } = await setUp();
    const draft = loadDraft(120);
    expect(attempts.has(draft.input)).toBe(false);

    const result = await attempts.attempt(draft);

    expect(result).toEqual({ status: "saved" });
    expect(attempts.has(draft.input)).toBe(true);
    expect(await storedLoad()).toBe(120);
  });

  it("joins a second save of the same typed value to the first write", async () => {
    const { attempts, loadDraft } = await setUp();
    const draft = loadDraft(120);
    const puts = spyOnStore(STORE, "put");

    const first = attempts.attempt(draft);
    const second = attempts.attempt(draft);

    expect(second).toBe(first);
    await second;
    expect(puts.calls).toBe(1);
  });

  it("writes again for a different typed value", async () => {
    const { attempts, loadDraft, storedLoad } = await setUp();
    const puts = spyOnStore(STORE, "put");

    await attempts.attempt(loadDraft(120));
    await attempts.attempt(loadDraft(45));

    expect(puts.calls).toBe(2);
    expect(await storedLoad()).toBe(45);
  });

  it("forgets a failed write, so the next save point tries again", async () => {
    const { attempts, loadDraft, storedLoad } = await setUp();
    const draft = loadDraft(120);
    let failing = true;
    spyOnStore(STORE, "put", () => failing);

    await expect(attempts.attempt(draft)).rejects.toThrow();
    expect(attempts.has(draft.input)).toBe(false);
    failing = false;

    await expect(attempts.attempt(draft)).resolves.toEqual({
      status: "saved",
    });
    expect(await storedLoad()).toBe(120);
  });
});
