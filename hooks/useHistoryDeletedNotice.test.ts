import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  markHistoryEntryDeleted,
  useHistoryDeletedNotice,
} from "./useHistoryDeletedNotice";

describe("useHistoryDeletedNotice (workout-history scope item 9)", () => {
  it("is false when no delete preceded the visit", () => {
    expect(renderHook(() => useHistoryDeletedNotice()).result.current).toBe(
      false,
    );
  });

  it("is true for the one visit after a delete, then false again", () => {
    markHistoryEntryDeleted();

    const first = renderHook(() => useHistoryDeletedNotice());
    first.rerender();
    expect(first.result.current).toBe(true);
    expect(renderHook(() => useHistoryDeletedNotice()).result.current).toBe(
      false,
    );
  });
});
