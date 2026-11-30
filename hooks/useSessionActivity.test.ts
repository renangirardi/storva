import { renderHook, waitFor } from "@testing-library/react";
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { DatabaseGuardState } from "./useDatabaseGuard";
import { useSessionActivity } from "./useSessionActivity";

const TEST_DATABASE_NAME = "storva-activity-test";

let database: StorvaDatabase | undefined;

async function openDatabase(): Promise<StorvaDatabase> {
  database = new StorvaDatabase({ name: TEST_DATABASE_NAME });
  await database.open();
  return database;
}

function session(id: string, status: string) {
  return { id, status } as never;
}

function renderActivity(guard: DatabaseGuardState) {
  return renderHook((props: DatabaseGuardState) => useSessionActivity(props), {
    initialProps: guard,
  });
}

afterEach(async () => {
  database?.close();
  database = undefined;
  await Dexie.delete(TEST_DATABASE_NAME);
});

describe("useSessionActivity", () => {
  it("is unknown while the database is opening", async () => {
    const { result } = renderActivity({ status: "opening" });

    expect(result.current.activity).toBe("unknown");
    expect(await result.current.recheck()).toBe("unknown");
  });

  it.each<DatabaseGuardState>([
    { status: "newer-version" },
    { status: "failed", errorName: "QuotaExceededError" },
    { status: "updated-elsewhere" },
  ])("is unavailable when the database is blocked ($status)", async (guard) => {
    const { result } = renderActivity(guard);

    expect(result.current.activity).toBe("unavailable");
    expect(await result.current.recheck()).toBe("unavailable");
  });

  it("is idle when no session is in progress", async () => {
    const db = await openDatabase();
    await db.workoutSessions.add(session("s1", "completed"));

    const { result } = renderActivity({ status: "open", db });

    await waitFor(() => expect(result.current.activity).toBe("idle"));
  });

  it("is in-progress while a session record has status in-progress", async () => {
    const db = await openDatabase();
    await db.workoutSessions.add(session("s1", "in-progress"));

    const { result } = renderActivity({ status: "open", db });

    await waitFor(() => expect(result.current.activity).toBe("in-progress"));
  });

  it("follows a session that ends, without remounting", async () => {
    const db = await openDatabase();
    await db.workoutSessions.add(session("s1", "in-progress"));
    const { result } = renderActivity({ status: "open", db });
    await waitFor(() => expect(result.current.activity).toBe("in-progress"));

    await db.workoutSessions.update("s1", { status: "completed" } as never);

    await waitFor(() => expect(result.current.activity).toBe("idle"));
  });

  it("follows a session that is deleted, without remounting", async () => {
    const db = await openDatabase();
    await db.workoutSessions.add(session("s1", "in-progress"));
    const { result } = renderActivity({ status: "open", db });
    await waitFor(() => expect(result.current.activity).toBe("in-progress"));

    await db.workoutSessions.delete("s1");

    await waitFor(() => expect(result.current.activity).toBe("idle"));
  });

  it("follows a session that starts, without remounting", async () => {
    const db = await openDatabase();
    const { result } = renderActivity({ status: "open", db });
    await waitFor(() => expect(result.current.activity).toBe("idle"));

    await db.workoutSessions.add(session("s1", "in-progress"));

    await waitFor(() => expect(result.current.activity).toBe("in-progress"));
  });

  it("rechecks with a fresh read of the database", async () => {
    const db = await openDatabase();
    const { result } = renderActivity({ status: "open", db });
    await waitFor(() => expect(result.current.activity).toBe("idle"));
    await db.workoutSessions.add(session("s1", "in-progress"));

    expect(await result.current.recheck()).toBe("in-progress");
  });

  it("rechecks as unknown when the read fails", async () => {
    const db = await openDatabase();
    const { result } = renderActivity({ status: "open", db });
    db.close({ disableAutoOpen: true });

    expect(await result.current.recheck()).toBe("unknown");
  });

  it("becomes unavailable when the open database is blocked later", async () => {
    const db = await openDatabase();
    const { result, rerender } = renderActivity({ status: "open", db });
    await waitFor(() => expect(result.current.activity).toBe("idle"));

    rerender({ status: "updated-elsewhere" });

    expect(result.current.activity).toBe("unavailable");
  });
});
