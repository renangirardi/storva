import { afterEach, describe, expect, it, vi } from "vitest";
import { preferredScrollBehavior } from "./preferredScrollBehavior";

// docs/features/session-scroll-to-next-exercise.md, Scope item 4.
const QUERY = "(prefers-reduced-motion: reduce)";

function windowWith(reduce: () => boolean) {
  const matchMedia = vi.fn((query: string) => ({
    matches: query === QUERY && reduce(),
  }));
  return {
    matchMedia: matchMedia as unknown as Window["matchMedia"],
    queries: matchMedia,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preferredScrollBehavior", () => {
  it("is smooth when reduced motion is not requested", () => {
    const win = windowWith(() => false);

    expect(preferredScrollBehavior(win)).toBe("smooth");
    expect(win.queries).toHaveBeenCalledWith(QUERY);
  });

  it("is auto when reduced motion is requested", () => {
    expect(preferredScrollBehavior(windowWith(() => true))).toBe("auto");
  });

  it("reads the setting on every call, so a change mid-session applies (edge case)", () => {
    let reduce = false;
    const win = windowWith(() => reduce);
    expect(preferredScrollBehavior(win)).toBe("smooth");

    reduce = true;

    expect(preferredScrollBehavior(win)).toBe("auto");
    expect(win.queries).toHaveBeenCalledTimes(2);
  });

  it("is auto when the window has no matchMedia", () => {
    expect(preferredScrollBehavior({})).toBe("auto");
  });

  it("is auto when matchMedia is not a function", () => {
    const broken = { matchMedia: null } as unknown as Partial<Window>;

    expect(preferredScrollBehavior(broken)).toBe("auto");
  });

  it("is auto in a browser without matchMedia, by default (jsdom)", () => {
    expect(window.matchMedia).toBeUndefined();

    expect(preferredScrollBehavior()).toBe("auto");
  });

  it("reads the global window by default", () => {
    const win = windowWith(() => false);
    vi.stubGlobal("matchMedia", win.matchMedia);

    expect(preferredScrollBehavior()).toBe("smooth");
    expect(win.queries).toHaveBeenCalledWith(QUERY);
  });
});
