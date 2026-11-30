import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { useLiveQuery } from "./useLiveQuery";

const databases = testDatabaseFactory("storva-live-query-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("useLiveQuery", () => {
  it("reports loading while there is nothing to query", () => {
    const { result } = renderHook(() => useLiveQuery(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("reports loading before the first result, then the result", async () => {
    const db = databases.open();
    await db.exercises.add(loadExercise("Squat"));
    const querier = () => db.exercises.count();

    const { result } = renderHook(() => useLiveQuery(querier));

    expect(result.current).toEqual({ status: "loading" });
    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: 1 }),
    );
  });

  it("follows later writes to the tables it reads", async () => {
    const db = databases.open();
    const querier = () => db.exercises.count();
    const { result } = renderHook(() => useLiveQuery(querier));
    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: 0 }),
    );

    await db.exercises.add(loadExercise("Squat"));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: 1 }),
    );
  });

  it("reports failed and logs the error name when the query rejects", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const querier = () => Promise.reject(new TypeError("boom"));

    const { result } = renderHook(() => useLiveQuery(querier));

    await waitFor(() => expect(result.current).toEqual({ status: "failed" }));
    const logged = JSON.parse(String(consoleError.mock.calls[0]?.[0]));
    expect(logged).toMatchObject({
      level: "error",
      message: "Live query failed",
      context: { errorName: "TypeError" },
    });
  });

  it("logs a generic error name when the query rejects with a non-Error", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const querier = () => Promise.reject("not an error");

    const { result } = renderHook(() => useLiveQuery(querier));

    await waitFor(() => expect(result.current).toEqual({ status: "failed" }));
    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0])).context).toEqual(
      { errorName: "Error" },
    );
  });

  it("goes back to loading rather than showing the old result when the querier changes", async () => {
    const first = () => Promise.resolve("first");
    const second = () => new Promise<string>(() => {});
    const { result, rerender } = renderHook(
      ({ querier }) => useLiveQuery(querier),
      { initialProps: { querier: first } },
    );
    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: "first" }),
    );

    rerender({ querier: second });

    expect(result.current).toEqual({ status: "loading" });
  });
});
