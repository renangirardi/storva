import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  withEntry,
} from "@/testing/sessionFixtures";
import { useSessionExpiryCheck } from "./useSessionExpiryCheck";

const databases = testDatabaseFactory("storva-expiry-check-hook-test");

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // Back to jsdom's own value.
  delete (document as { visibilityState?: unknown }).visibilityState;
  await databases.dispose();
});

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
}

async function seededWithDoneSet() {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = withEntry(seeded.session, 0, { sets: [loadSet(12, 8)] });
  await db.workoutSessions.put(session);
  return { db, session };
}

describe("useSessionExpiryCheck", () => {
  it("reports not checked while there is no database", () => {
    const { result } = renderHook(() => useSessionExpiryCheck(null));

    expect(result.current).toBe(false);
  });

  it("expires a session from an earlier day on mount, then reports checked (criterion 19b)", async () => {
    const { db, session } = await seededWithDoneSet();
    setDeviceClock(NEXT_DAY);

    const { result } = renderHook(() => useSessionExpiryCheck(db));

    await waitFor(() => expect(result.current).toBe(true));
    expect(await db.workoutSessions.get(session.id)).toMatchObject({
      status: "finished",
      finishedAt: NEXT_DAY.toISOString(),
    });
  });

  it("leaves a session from today in progress and still reports checked", async () => {
    const { db, session } = await seededWithDoneSet();
    setDeviceClock(SAME_DAY);

    const { result } = renderHook(() => useSessionExpiryCheck(db));

    await waitFor(() => expect(result.current).toBe(true));
    expect((await db.workoutSessions.get(session.id))?.status).toBe(
      "in-progress",
    );
  });

  it("checks again when the app becomes visible (criterion 19f)", async () => {
    const { db, session } = await seededWithDoneSet();
    setDeviceClock(SAME_DAY);
    const { result } = renderHook(() =>
      useSessionExpiryCheck(db, { recheckOnVisible: true }),
    );
    await waitFor(() => expect(result.current).toBe(true));
    vi.setSystemTime(NEXT_DAY);

    setVisibility("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await waitFor(async () =>
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      ),
    );
  });

  it("does not check when the app becomes hidden", async () => {
    const { db } = await seededWithDoneSet();
    setDeviceClock(SAME_DAY);
    const { result } = renderHook(() =>
      useSessionExpiryCheck(db, { recheckOnVisible: true }),
    );
    await waitFor(() => expect(result.current).toBe(true));
    const transaction = vi.spyOn(db, "transaction");

    setVisibility("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(transaction).not.toHaveBeenCalled();
  });

  it("ignores visibility changes unless asked to recheck", async () => {
    const { db } = await seededWithDoneSet();
    setDeviceClock(SAME_DAY);
    const { result } = renderHook(() => useSessionExpiryCheck(db));
    await waitFor(() => expect(result.current).toBe(true));
    const transaction = vi.spyOn(db, "transaction");

    setVisibility("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(transaction).not.toHaveBeenCalled();
  });

  it("stops listening once unmounted", async () => {
    const { db } = await seededWithDoneSet();
    setDeviceClock(SAME_DAY);
    const { result, unmount } = renderHook(() =>
      useSessionExpiryCheck(db, { recheckOnVisible: true }),
    );
    await waitFor(() => expect(result.current).toBe(true));
    unmount();
    const transaction = vi.spyOn(db, "transaction");

    setVisibility("visible");
    document.dispatchEvent(new Event("visibilitychange"));

    expect(transaction).not.toHaveBeenCalled();
  });

  it("logs one console.error line and still reports checked when the expiry fails (criterion 19g)", async () => {
    const { db, session } = await seededWithDoneSet();
    setDeviceClock(NEXT_DAY);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.spyOn(db.workoutSessions, "update").mockRejectedValueOnce(
      Object.assign(new Error("Quota"), { name: "QuotaExceededError" }),
    );

    const { result } = renderHook(() => useSessionExpiryCheck(db));

    await waitFor(() => expect(result.current).toBe(true));
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(consoleError.mock.calls[0][0]))).toMatchObject({
      level: "error",
      message: "Expiring a workout session failed",
      context: { errorName: "QuotaExceededError" },
    });
    vi.restoreAllMocks();
    expect((await db.workoutSessions.get(session.id))?.status).toBe(
      "in-progress",
    );
  });
});
