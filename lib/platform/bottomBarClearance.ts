import { preferredScrollBehavior } from "./preferredScrollBehavior";

// Keeps a focused control clear of a bar that covers the bottom of the screen:
// the root's `scroll-padding-bottom`, shared by every such bar
// (docs/features/update-banner-focus-clearance.md).

const PROPERTY = "scroll-padding-bottom";

/** One entry per owner, oldest first; the latest one's value applies. */
const claims: { value: string }[] = [];

function applyLatestClaim(): void {
  const { style } = document.documentElement;
  const latest = claims.at(-1);
  if (latest) {
    style.setProperty(PROPERTY, latest.value);
  } else {
    style.removeProperty(PROPERTY);
  }
}

/**
 * Reserves `value` at the bottom of the root's scroll area for one owner. The
 * returned function removes this owner's value only, so another's stays.
 */
export function reserveScrollPaddingBottom(value: string): () => void {
  const claim = { value };
  claims.push(claim);
  applyLatestClaim();
  return () => {
    const index = claims.indexOf(claim);
    if (index !== -1) {
      claims.splice(index, 1);
      applyLatestClaim();
    }
  };
}

/**
 * Reserves `bar`'s border-box height, rounded up to a whole pixel, plus
 * `extraPx`, and follows it as it changes. Without `ResizeObserver` the height
 * read now is kept. The returned function stops both.
 */
export function reserveSpaceForBar(bar: Element, extraPx: number): () => void {
  let release: (() => void) | undefined;
  const reserve = () => {
    const height = Math.ceil(bar.getBoundingClientRect().height);
    // The new claim goes in before the old one leaves: never absent between.
    const previous = release;
    release = reserveScrollPaddingBottom(`${height + extraPx}px`);
    previous?.();
  };
  reserve();
  const observer =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(reserve)
      : undefined;
  // The default, `content-box`, would miss a change of padding or border.
  observer?.observe(bar, { box: "border-box" });
  return () => {
    observer?.disconnect();
    release?.();
  };
}

/**
 * Scrolls the focused control clear if `bar` covers any of it, without moving
 * focus. Call after the space is reserved, or the browser sees nothing to do.
 * A control in an open dialog is above the bar already.
 */
export function scrollFocusedClearOf(bar: Element): void {
  const focused = document.activeElement;
  if (
    !focused ||
    focused === document.body ||
    focused.closest("dialog[open]")
  ) {
    return;
  }
  const control = focused.getBoundingClientRect();
  const cover = bar.getBoundingClientRect();
  const overlaps =
    control.top < cover.bottom &&
    control.bottom > cover.top &&
    control.left < cover.right &&
    control.right > cover.left;
  if (overlaps) {
    focused.scrollIntoView({
      block: "nearest",
      behavior: preferredScrollBehavior(),
    });
  }
}
