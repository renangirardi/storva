import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startWorkoutSession } from "@/lib/db/startWorkoutSession";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addRawSessions,
  seedPushDay,
  seedPushDaySession,
  STARTED_AT,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import { useInProgressSession } from "./useInProgressSession";

const databases = testDatabaseFactory("storva-use-session-test");

afterEach(() => databases.dispose());

describe("useInProgressSession", () => {
  it("stays loading while there is no database", () => {
    const { result } = renderHook(() => useInProgressSession(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("is ready with the running session", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);

    const { result } = renderHook(() => useInProgressSession(db));

    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: session, unreadable: [] },
      }),
    );
  });

  it("gives a readable session and an unreadable record together (criterion 24g)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    await addRawSessions(db, unreadableRecord({ id: "a" }));

    const { result } = renderHook(() => useInProgressSession(db));

    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: session, unreadable: [{ key: "a" }] },
      }),
    );
    warn.mockRestore();
  });

  it("follows a session started elsewhere, then discarded", async () => {
    const db = databases.open();
    const { workout } = await seedPushDay(db);
    const { result } = renderHook(() => useInProgressSession(db));
    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: undefined, unreadable: [] },
      }),
    );

    await startWorkoutSession(db, workout.id, STARTED_AT);
    await waitFor(() =>
      expect(
        result.current.status === "ready" &&
          result.current.value.readable?.workoutName,
      ).toBe("Push day"),
    );

    await db.workoutSessions.clear();
    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: undefined, unreadable: [] },
      }),
    );
  });
});
