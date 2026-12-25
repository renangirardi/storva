import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  box,
  FakeResizeObserver,
  observedElements,
  recordScrolls,
  rootScrollPadding,
} from "@/testing/bottomBarLayout";
import {
  reserveScrollPaddingBottom,
  reserveSpaceForBar,
  scrollFocusedClearOf,
} from "./bottomBarClearance";

// docs/features/update-banner-focus-clearance.md.

const releases: (() => void)[] = [];

/** Released after each test, so no claim outlives it. */
function track(release: () => void): () => void {
  releases.push(release);
  return release;
}

function elementAt(tag: string, rect: () => DOMRect): HTMLElement {
  const element = document.body.appendChild(document.createElement(tag));
  element.getBoundingClientRect = rect;
  return element;
}

/** A banner from y 510 to y 624 across a 360 px wide screen. */
const bannerElement = () => elementAt("div", () => box(510, 624));

function focusedField(rect: DOMRect, parent?: HTMLElement): HTMLElement {
  const field = elementAt("input", () => rect);
  parent?.appendChild(field);
  field.focus();
  return field;
}

beforeEach(() => {
  FakeResizeObserver.instances = [];
});

afterEach(() => {
  releases.splice(0).forEach((release) => release());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("reserveScrollPaddingBottom", () => {
  it("applies the latest owner's value", () => {
    track(reserveScrollPaddingBottom("100px"));
    track(reserveScrollPaddingBottom("200px"));

    expect(rootScrollPadding()).toBe("200px");
  });

  it("keeps the later owner's value when the earlier one leaves", () => {
    const first = track(reserveScrollPaddingBottom("100px"));
    track(reserveScrollPaddingBottom("200px"));

    first();

    expect(rootScrollPadding()).toBe("200px");
  });

  it("returns to the earlier owner's value when the later one leaves", () => {
    track(reserveScrollPaddingBottom("100px"));
    const second = track(reserveScrollPaddingBottom("200px"));

    second();

    expect(rootScrollPadding()).toBe("100px");
  });

  it("removes the property when the last owner leaves", () => {
    const release = track(reserveScrollPaddingBottom("100px"));

    release();

    expect(rootScrollPadding()).toBe("");
  });

  it("removes nobody else's value when one owner releases twice", () => {
    const first = track(reserveScrollPaddingBottom("100px"));
    track(reserveScrollPaddingBottom("100px"));

    first();
    first();

    expect(rootScrollPadding()).toBe("100px");
  });
});

describe("reserveSpaceForBar", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  });

  it("rounds a fractional height up to a whole pixel before adding the extra", () => {
    track(
      reserveSpaceForBar(
        elementAt("div", () => box(0, 113.4)),
        32,
      ),
    );

    expect(rootScrollPadding()).toBe("146px");
  });

  it("observes the border box, so a change of padding or border is seen", () => {
    const bar = bannerElement();

    track(reserveSpaceForBar(bar, 32));

    expect(FakeResizeObserver.instances[0].observed.get(bar)).toEqual({
      box: "border-box",
    });
  });

  it("never removes the property while it follows a new height", () => {
    let height = 114;
    track(
      reserveSpaceForBar(
        elementAt("div", () => box(0, height)),
        32,
      ),
    );
    const remove = vi.spyOn(document.documentElement.style, "removeProperty");

    height = 238;
    FakeResizeObserver.instances[0].report();

    expect(rootScrollPadding()).toBe("270px");
    expect(remove).not.toHaveBeenCalled();
  });

  it("stops observing and removes its value when released after a change", () => {
    let height = 114;
    const release = track(
      reserveSpaceForBar(
        elementAt("div", () => box(0, height)),
        32,
      ),
    );
    height = 82;
    FakeResizeObserver.instances[0].report();

    release();

    expect(observedElements()).toEqual([]);
    expect(rootScrollPadding()).toBe("");
  });

  it("keeps the height read at the start when there is no ResizeObserver", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    const release = track(reserveSpaceForBar(bannerElement(), 32));

    expect(rootScrollPadding()).toBe("146px");
    release();
    expect(rootScrollPadding()).toBe("");
  });
});

describe("scrollFocusedClearOf", () => {
  it.each([
    ["fully under the bar", box(556, 604)],
    ["partly under its top edge", box(480, 528)],
    ["partly under its bottom edge", box(600, 648)],
    ["taller than the free area above it", box(20, 620)],
  ])("scrolls a control that is %s once", (_label, rect) => {
    const scrolls = recordScrolls();
    const field = focusedField(rect);

    scrollFocusedClearOf(bannerElement());

    expect(scrolls).toEqual([
      {
        target: field,
        options: { block: "nearest", behavior: "auto" },
        reserved: "",
      },
    ]);
  });

  it.each([
    ["ends above the bar", box(400, 448)],
    ["ends exactly at the bar's top", box(462, 510)],
    ["starts exactly at the bar's bottom", box(624, 672)],
    ["was scrolled off the top of the screen", box(-200, -152)],
    ["is beside the bar, to its right", box(556, 604, 360, 500)],
    ["is beside the bar, to its left", box(556, 604, -100, 0)],
  ])("does not scroll a control that %s", (_label, rect) => {
    const scrolls = recordScrolls();
    focusedField(rect);

    scrollFocusedClearOf(bannerElement());

    expect(scrolls).toEqual([]);
  });

  it("does not scroll when nothing but the body has focus", () => {
    const scrolls = recordScrolls();
    document.body.getBoundingClientRect = () => box(0, 640);
    expect(document.activeElement).toBe(document.body);

    scrollFocusedClearOf(bannerElement());

    expect(scrolls).toEqual([]);
    delete (document.body as { getBoundingClientRect?: unknown })
      .getBoundingClientRect;
  });

  it("does not scroll when the document has no active element", () => {
    const scrolls = recordScrolls();
    vi.spyOn(document, "activeElement", "get").mockReturnValue(null);

    scrollFocusedClearOf(bannerElement());

    expect(scrolls).toEqual([]);
  });

  it("does not scroll a control inside an open dialog", () => {
    const scrolls = recordScrolls();
    const dialog = elementAt("dialog", () => box(0, 640));
    dialog.setAttribute("open", "");
    focusedField(box(556, 604), dialog);

    scrollFocusedClearOf(bannerElement());

    expect(scrolls).toEqual([]);
  });
});
