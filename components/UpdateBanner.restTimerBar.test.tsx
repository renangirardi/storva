import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REST_TIMER_RESERVED_SPACE } from "@/styles/restTimer";
import { fakeBarLayout, rootScrollPadding } from "@/testing/bottomBarLayout";
import RestTimerBar from "./RestTimerBar";
import UpdateBanner from "./UpdateBanner";

// docs/features/update-banner-focus-clearance.md, criterion 4: neither owner
// of the root's `scroll-padding-bottom` erases the other's value.

const BANNER_SPACE = "146px";
const EXERCISES = [{ exerciseId: "a", restSec: 90, done: false }];

interface Shown {
  banner?: boolean;
  bar?: boolean;
}

function Bars({ banner = false, bar = false }: Shown) {
  return (
    <>
      {bar && <RestTimerBar key="bar" exercises={EXERCISES} />}
      {banner && (
        <UpdateBanner key="banner" onReload={() => {}} onLater={() => {}} />
      )}
    </>
  );
}

function renderBars(first: Shown) {
  const layout = fakeBarLayout(114);
  const remove = vi.spyOn(document.documentElement.style, "removeProperty");
  const view = render(<Bars {...first} />);
  return {
    layout,
    remove,
    show: (shown: Shown) => view.rerender(<Bars {...shown} />),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const MOUNT_ORDERS: [string, Shown][] = [
  ["the banner mounted first", { banner: true }],
  ["the rest timer bar mounted first", { bar: true }],
];

describe("criterion 4: neither owner erases the other", () => {
  describe.each(MOUNT_ORDERS)("with %s", (_label, first) => {
    it("keeps the property present while both are mounted", () => {
      const { remove, show } = renderBars(first);

      show({ banner: true, bar: true });

      expect([BANNER_SPACE, REST_TIMER_RESERVED_SPACE]).toContain(
        rootScrollPadding(),
      );
      expect(remove).not.toHaveBeenCalled();
    });

    it("leaves the banner's value when the bar unmounts first, then nothing", () => {
      const { remove, show } = renderBars(first);
      show({ banner: true, bar: true });

      show({ banner: true });
      expect(rootScrollPadding()).toBe(BANNER_SPACE);
      expect(remove).not.toHaveBeenCalled();

      show({});
      expect(rootScrollPadding()).toBe("");
    });

    it("leaves the bar's value when the banner unmounts first, then nothing", () => {
      const { remove, show } = renderBars(first);
      show({ banner: true, bar: true });

      show({ bar: true });
      expect(rootScrollPadding()).toBe(REST_TIMER_RESERVED_SPACE);
      expect(remove).not.toHaveBeenCalled();

      show({});
      expect(rootScrollPadding()).toBe("");
    });

    it("removes the property when both unmount in one render", () => {
      const { show } = renderBars(first);
      show({ banner: true, bar: true });

      show({});

      expect(rootScrollPadding()).toBe("");
    });
  });

  it("leaves the banner's value when it replaces the bar in one render", () => {
    const { remove, show } = renderBars({ bar: true });

    show({ banner: true });

    expect(rootScrollPadding()).toBe(BANNER_SPACE);
    expect(remove).not.toHaveBeenCalled();
    show({});
    expect(rootScrollPadding()).toBe("");
  });

  it("leaves the bar's value when it replaces the banner in one render", () => {
    const { show } = renderBars({ banner: true });

    show({ bar: true });

    expect(rootScrollPadding()).toBe(REST_TIMER_RESERVED_SPACE);
    show({});
    expect(rootScrollPadding()).toBe("");
  });

  it("leaves the banner's latest height when it changed while both were mounted", () => {
    const { layout, show } = renderBars({ banner: true });
    show({ banner: true, bar: true });
    layout.resizeBanner(238);

    show({ banner: true });
    expect(rootScrollPadding()).toBe("270px");

    show({});
    expect(rootScrollPadding()).toBe("");
  });

  it("leaves the bar's value when the banner leaves after changing height", () => {
    const { layout, show } = renderBars({ bar: true });
    show({ banner: true, bar: true });
    layout.resizeBanner(238);

    show({ bar: true });

    expect(rootScrollPadding()).toBe(REST_TIMER_RESERVED_SPACE);
  });
});
