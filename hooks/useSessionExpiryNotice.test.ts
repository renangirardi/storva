import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { dismissSessionExpiryNotice } from "@/lib/db/dismissSessionExpiryNotice";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "@/lib/db/getSessionExpiryNotice";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { useSessionExpiryNotice } from "./useSessionExpiryNotice";

const databases = testDatabaseFactory("storva-use-expiry-notice-test");

afterEach(() => databases.dispose());

const NOTICE = {
  outcome: "discarded" as const,
  workoutName: "Push day",
  startedAt: "2026-11-30T21:05:00.000Z",
};

describe("useSessionExpiryNotice", () => {
  it("stays loading while there is no database", () => {
    const { result } = renderHook(() => useSessionExpiryNotice(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("shows a stored notice and drops it once dismissed", async () => {
    const db = databases.open();
    await db.meta.put({ key: SESSION_EXPIRY_NOTICE_META_KEY, value: NOTICE });
    const { result } = renderHook(() => useSessionExpiryNotice(db));
    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: NOTICE }),
    );

    await dismissSessionExpiryNotice(db);

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: undefined }),
    );
  });
});
