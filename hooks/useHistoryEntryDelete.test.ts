import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { addRawSessions } from "@/testing/sessionFixtures";
import { pushDay } from "@/testing/unreadableHistoryFixtures";
import { useHistoryEntryDelete } from "./useHistoryEntryDelete";

const databases = testDatabaseFactory("storva-use-history-entry-delete");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup(readable: boolean) {
  const db = databases.open();
  const session = pushDay();
  await addRawSessions(db, { ...session });
  const callbacks = { onDeleted: vi.fn(), onNotFound: vi.fn() };
  const view = renderHook(
    (shown: boolean) => useHistoryEntryDelete(db, session.id, shown, callbacks),
    { initialProps: readable },
  );
  return { db, callbacks, ...view };
}

describe("useHistoryEntryDelete", () => {
  it("deletes nothing when confirmed with no dialog open", async () => {
    const { db, callbacks, result } = await setup(true);

    await act(() => result.current.confirm());

    expect(await db.workoutSessions.count()).toBe(1);
    expect(callbacks.onDeleted).not.toHaveBeenCalled();
  });

  it("closes a dialog opened for an unreadable entry once it can be read", async () => {
    const { result, rerender } = await setup(false);
    act(() => result.current.ask());

    rerender(true);

    expect(result.current.confirming).toBe(false);
  });

  it("keeps a readable record that was shown as unreadable, with no callback", async () => {
    const { db, callbacks, result } = await setup(false);
    act(() => result.current.ask());

    await act(() => result.current.confirm());

    expect(result.current.confirming).toBe(false);
    expect(await db.workoutSessions.count()).toBe(1);
    expect(callbacks.onDeleted).not.toHaveBeenCalled();
    expect(callbacks.onNotFound).not.toHaveBeenCalled();
  });

  it("deletes a readable entry the user asked to delete", async () => {
    const { db, callbacks, result } = await setup(true);
    act(() => result.current.ask());

    await act(() => result.current.confirm());

    await waitFor(() => expect(callbacks.onDeleted).toHaveBeenCalled());
    expect(await db.workoutSessions.count()).toBe(0);
  });
});
