import { vi } from "vitest";

// jsdom has no layout and no `ResizeObserver`: the tests of the space a bottom
// bar reserves supply the sizes and report the size changes themselves
// (docs/features/update-banner-focus-clearance.md).

export const UPDATE_BANNER_TEXT = "A new version of storva is ready.";

/** Where the banner's bottom edge sits on a 360x640 screen. */
const BANNER_BOTTOM = 624;

export class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly observed = new Map<Element, ResizeObserverOptions | undefined>();

  constructor(private readonly callback: () => void) {
    FakeResizeObserver.instances.push(this);
  }

  observe(target: Element, options?: ResizeObserverOptions): void {
    this.observed.set(target, options);
  }

  disconnect(): void {
    this.observed.clear();
  }

  /** Reports a size change, as long as something is still observed. */
  report(): void {
    if (this.observed.size > 0) {
      this.callback();
    }
  }
}

/** The elements some observer is still watching. */
export function observedElements(): Element[] {
  return FakeResizeObserver.instances.flatMap((observer) => [
    ...observer.observed.keys(),
  ]);
}

export function rootScrollPadding(): string {
  return document.documentElement.style.scrollPaddingBottom;
}

/** A 360 px wide box between `top` and `bottom`, or between `left` and `right`. */
export function box(
  top: number,
  bottom: number,
  left = 0,
  right = 360,
): DOMRect {
  return {
    top,
    bottom,
    left,
    right,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    toJSON: () => ({}),
  };
}

function isUpdateBanner(element: Element): boolean {
  return (
    element.getAttribute("role") === "status" &&
    element.textContent.startsWith(UPDATE_BANNER_TEXT)
  );
}

/**
 * Call before the render, and undo with `vi.restoreAllMocks()` and
 * `vi.unstubAllGlobals()`.
 */
export function fakeBarLayout(initialBannerHeight = 114) {
  let bannerHeight = initialBannerHeight;
  const boxes = new Map<Element, DOMRect>();
  FakeResizeObserver.instances = [];
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      if (isUpdateBanner(this)) {
        return box(BANNER_BOTTOM - bannerHeight, BANNER_BOTTOM);
      }
      return boxes.get(this) ?? box(0, 0);
    },
  );
  return {
    place(element: Element, rect: DOMRect): void {
      boxes.set(element, rect);
    },
    /** The banner takes this height, and its observer hears of it. */
    resizeBanner(height: number): void {
      bannerHeight = height;
      FakeResizeObserver.instances.forEach((observer) => observer.report());
    },
  };
}

/** Records each `scrollIntoView` with what was reserved when it was called. */
export function recordScrolls() {
  const scrolls: {
    target: Element;
    options: unknown;
    reserved: string;
  }[] = [];
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
    this: Element,
    options?: boolean | ScrollIntoViewOptions,
  ) {
    scrolls.push({ target: this, options, reserved: rootScrollPadding() });
  });
  return scrolls;
}
