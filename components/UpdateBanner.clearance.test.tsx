import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  box,
  fakeBarLayout,
  observedElements,
  recordScrolls,
  rootScrollPadding,
  UPDATE_BANNER_TEXT,
} from "@/testing/bottomBarLayout";
import ConfirmDialog from "./ConfirmDialog";
import UpdateBanner from "./UpdateBanner";

// docs/features/update-banner-focus-clearance.md, criteria 2, 3 and 5.

const FIELD = { name: "Rest (seconds)" };

function Screen({
  banner,
  dialog = false,
}: {
  banner: boolean;
  dialog?: boolean;
}) {
  const [dismissed, setDismissed] = useState(false);
  return (
    <>
      <input type="text" aria-label="Rest (seconds)" />
      <ConfirmDialog
        open={dialog}
        message="Discard this workout?"
        confirmLabel="Discard"
        confirmIcon="discard"
        onConfirm={() => {}}
        onCancel={() => {}}
      />
      {banner && !dismissed && (
        <UpdateBanner onReload={() => {}} onLater={() => setDismissed(true)} />
      )}
    </>
  );
}

/** The field has focus at `rect` when the banner arrives. */
function arriveOver(rect: DOMRect) {
  const layout = fakeBarLayout();
  const scrolls = recordScrolls();
  const view = render(<Screen banner={false} />);
  const field = screen.getByRole("textbox", FIELD);
  layout.place(field, rect);
  field.focus();
  view.rerender(<Screen banner />);
  return { ...view, layout, scrolls, field };
}

function reducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduce })),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("criterion 2: the space follows the banner", () => {
  it("reserves 146px for a 114 px banner, then 270px at 238 and 114px at 82", () => {
    const layout = fakeBarLayout(114);
    render(<Screen banner />);
    expect(rootScrollPadding()).toBe("146px");

    layout.resizeBanner(238);
    expect(rootScrollPadding()).toBe("270px");

    layout.resizeBanner(82);
    expect(rootScrollPadding()).toBe("114px");
  });

  it("rounds a 113.4 px banner up and reserves 146px", () => {
    fakeBarLayout(113.4);

    render(<Screen banner />);

    expect(rootScrollPadding()).toBe("146px");
  });

  it("removes the property and stops observing after Later", async () => {
    fakeBarLayout();
    render(<Screen banner />);
    expect(observedElements()).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Later" }));

    expect(rootScrollPadding()).toBe("");
    expect(observedElements()).toEqual([]);
  });

  it("removes the property and stops observing after unmount", () => {
    const layout = fakeBarLayout();
    const { unmount } = render(<Screen banner />);
    layout.resizeBanner(238);

    unmount();

    expect(rootScrollPadding()).toBe("");
    expect(observedElements()).toEqual([]);
  });
});

describe("criterion 3: arrival over the focused control", () => {
  it.each([
    ["fully", box(556, 604)],
    ["partly", box(486, 534)],
  ])(
    "scrolls the field the banner covers %s once, after reserving the space, and keeps its focus",
    (_label, rect) => {
      reducedMotion(false);

      const { scrolls, field } = arriveOver(rect);

      expect(scrolls).toEqual([
        {
          target: field,
          options: { block: "nearest", behavior: "smooth" },
          reserved: "146px",
        },
      ]);
      expect(document.activeElement).toBe(field);
    },
  );

  it("scrolls at once when reduced motion is requested", () => {
    reducedMotion(true);

    const { scrolls } = arriveOver(box(556, 604));

    expect(scrolls.map((scroll) => scroll.options)).toEqual([
      { block: "nearest", behavior: "auto" },
    ]);
  });

  it("does not scroll when the field ends above the banner", () => {
    const { scrolls } = arriveOver(box(400, 448));

    expect(rootScrollPadding()).toBe("146px");
    expect(scrolls).toEqual([]);
  });

  it("does not scroll when focus is on the body", () => {
    const layout = fakeBarLayout();
    const scrolls = recordScrolls();
    layout.place(document.body, box(0, 640));
    const view = render(<Screen banner={false} />);
    expect(document.activeElement).toBe(document.body);

    view.rerender(<Screen banner />);

    expect(rootScrollPadding()).toBe("146px");
    expect(scrolls).toEqual([]);
  });

  it("does not scroll a control in an open modal dialog", () => {
    const layout = fakeBarLayout();
    const scrolls = recordScrolls();
    const view = render(<Screen banner={false} dialog />);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    layout.place(cancel, box(556, 604));
    expect(document.activeElement).toBe(cancel);

    view.rerender(<Screen banner dialog />);

    expect(rootScrollPadding()).toBe("146px");
    expect(scrolls).toEqual([]);
  });

  it("does not scroll again when the banner changes height", () => {
    const { layout, scrolls } = arriveOver(box(556, 604));

    layout.resizeBanner(238);
    layout.resizeBanner(82);

    expect(scrolls).toHaveLength(1);
  });

  it("does not scroll when the banner only re-renders", () => {
    const { rerender, scrolls } = arriveOver(box(556, 604));

    rerender(<Screen banner />);

    expect(scrolls).toHaveLength(1);
  });
});

describe("criterion 5: without ResizeObserver", () => {
  it("still shows the banner, reserves the space and hides on Later", async () => {
    expect(typeof ResizeObserver).toBe("undefined");
    render(<Screen banner />);
    expect(screen.getByRole("status").textContent).toContain(
      UPDATE_BANNER_TEXT,
    );
    // jsdom measures the banner as 0 px, so only the extra 32 px show.
    expect(rootScrollPadding()).toBe("32px");

    await userEvent.click(screen.getByRole("button", { name: "Later" }));

    expect(screen.queryByRole("status")).toBeNull();
    expect(rootScrollPadding()).toBe("");
  });
});
