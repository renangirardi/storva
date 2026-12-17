import { describe, expect, it } from "vitest";
import {
  historyPageCount,
  historyPageNoticeText,
  historyPagePath,
  resolveHistoryPage,
  sliceHistoryPage,
} from "./historyPages";

const INVALID = { kind: "invalid" };

describe("historyPageCount", () => {
  it.each([
    [0, 1],
    [1, 1],
    [20, 1],
    [21, 2],
    [45, 3],
    [200, 10],
  ])("%i entries make %i pages", (entries, pages) => {
    expect(historyPageCount(entries)).toBe(pages);
  });
});

describe("resolveHistoryPage", () => {
  it("shows page 1 with no notice when page is absent", () => {
    expect(resolveHistoryPage([], 45)).toEqual({
      page: 1,
      pageCount: 3,
      notice: null,
    });
  });

  it.each([
    ["1", 1],
    ["3", 3],
  ])("shows valid page %s with no notice", (value, page) => {
    expect(resolveHistoryPage([value], 45)).toEqual({
      page,
      pageCount: 3,
      notice: null,
    });
  });

  it.each(["", "abc", "0", "-1", "2.5", "02", "+2", "1e3", " 2", "２", "0x2"])(
    "falls back to page 1 for malformed %j",
    (value) => {
      expect(resolveHistoryPage([value], 45)).toEqual({
        page: 1,
        pageCount: 3,
        notice: INVALID,
      });
    },
  );

  it("falls back to page 1 for a repeated page", () => {
    expect(resolveHistoryPage(["2", "3"], 45).notice).toEqual(INVALID);
    expect(resolveHistoryPage(["2", "3"], 45).page).toBe(1);
  });

  it.each(["4", "99999999999999999999", "9".repeat(400)])(
    "shows the last page for too-high %s",
    (value) => {
      expect(resolveHistoryPage([value], 45)).toEqual({
        page: 3,
        pageCount: 3,
        notice: { kind: "tooHigh", page: 3 },
      });
    },
  );

  it("reports page 1 as the last page with no entries", () => {
    expect(resolveHistoryPage(["2"], 0)).toEqual({
      page: 1,
      pageCount: 1,
      notice: { kind: "tooHigh", page: 1 },
    });
  });
});

describe("historyPageNoticeText", () => {
  it("words both notices", () => {
    expect(historyPageNoticeText({ kind: "invalid" })).toBe(
      "The page in the address isn't valid, so page 1 is shown.",
    );
    expect(historyPageNoticeText({ kind: "tooHigh", page: 3 })).toBe(
      "That page doesn't exist, so page 3, the last one, is shown.",
    );
  });
});

describe("sliceHistoryPage", () => {
  const items = Array.from({ length: 45 }, (_, index) => index);

  it("cuts pages of 20 and a short last page", () => {
    expect(sliceHistoryPage(items, 1)).toEqual(items.slice(0, 20));
    expect(sliceHistoryPage(items, 2)).toEqual(items.slice(20, 40));
    expect(sliceHistoryPage(items, 3)).toEqual(items.slice(40));
  });

  it("returns every item exactly once across pages", () => {
    const all = [1, 2, 3].flatMap((page) => sliceHistoryPage(items, page));
    expect(all).toEqual(items);
  });

  it("returns nothing for an empty list", () => {
    expect(sliceHistoryPage([], 1)).toEqual([]);
  });
});

describe("historyPagePath", () => {
  it("links page 1 as /history and others with ?page", () => {
    expect(historyPagePath(1)).toBe("/history");
    expect(historyPagePath(2)).toBe("/history?page=2");
  });
});
