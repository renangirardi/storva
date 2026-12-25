import { render, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rootScrollPadding } from "@/testing/bottomBarLayout";
import { useBottomBarClearance } from "./useBottomBarClearance";

// docs/features/update-banner-focus-clearance.md. jsdom measures every bar as
// 0 px high, so only the extra space shows.

function Bar({ extraPx }: { extraPx: number }) {
  const ref = useBottomBarClearance<HTMLDivElement>(extraPx);
  return <div ref={ref}>Bar</div>;
}

afterEach(() => vi.restoreAllMocks());

describe("useBottomBarClearance", () => {
  it("reserves nothing and does not scroll when the ref is not attached", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");

    renderHook(() => useBottomBarClearance(32));

    expect(rootScrollPadding()).toBe("");
    expect(scroll).not.toHaveBeenCalled();
  });

  it("replaces its value when the extra space changes, and removes it on unmount", () => {
    const { rerender, unmount } = render(<Bar extraPx={32} />);
    expect(rootScrollPadding()).toBe("32px");

    rerender(<Bar extraPx={16} />);
    expect(rootScrollPadding()).toBe("16px");

    unmount();
    expect(rootScrollPadding()).toBe("");
  });
});
