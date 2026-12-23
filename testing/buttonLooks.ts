/**
 * Helpers for tests of a button that moves between looks on one element
 * (docs/features/secondary-button-border-longhands.md).
 */
import { vi } from "vitest";
import { colors } from "@/styles/tokens";
import { toRgb } from "./colors";

/** The five inline properties the Feature Brief compares, one by one. */
export function inlineLook(element: HTMLElement) {
  const { borderWidth, borderStyle, borderColor, color, cursor } =
    element.style;
  return { borderWidth, borderStyle, borderColor, color, cursor };
}

/** An available secondary button: the `borderStrong` outline. */
export const AVAILABLE_SECONDARY_LOOK = {
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: toRgb(colors.borderStrong),
  color: toRgb(colors.text),
  cursor: "pointer",
};

/** The same button while unavailable: muted. */
export const UNAVAILABLE_SECONDARY_LOOK = {
  ...AVAILABLE_SECONDARY_LOOK,
  borderColor: toRgb(colors.border),
  color: toRgb(colors.textMuted),
  cursor: "not-allowed",
};

/**
 * Watches `console.error` from now on and returns React's warnings about
 * mixing a shorthand and a longhand style. Call `vi.restoreAllMocks()` after
 * each test.
 */
export function watchStyleWarnings(): () => unknown[][] {
  const spy = vi.spyOn(console, "error");
  return () =>
    spy.mock.calls.filter((args) =>
      args.join(" ").includes("a style property during rerender"),
    );
}
