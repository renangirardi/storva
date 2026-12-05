import { expect } from "vitest";

/**
 * ui-icons-actions-lists criteria 2 and 3: checks `element` (a button or a
 * link) holds exactly one decorative lucide `svg`, as its first child, with
 * `lucideClass`, `aria-hidden="true"` and a `currentColor` stroke, so the icon
 * follows the label's colour. Returns the `svg` for further checks.
 */
export function expectLeadingActionIcon(
  element: HTMLElement,
  lucideClass: string,
): SVGSVGElement {
  const svgs = element.querySelectorAll("svg");
  expect(svgs).toHaveLength(1);
  const [svg] = svgs;
  expect(element.firstChild).toBe(svg);
  expect(svg.classList.contains(lucideClass)).toBe(true);
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(svg.getAttribute("stroke")).toBe("currentColor");
  return svg;
}

/** Checks `element` holds no `svg` at all (Cancel, an icon-less confirm). */
export function expectNoIcon(element: HTMLElement): void {
  expect(element.querySelectorAll("svg")).toHaveLength(0);
}

/**
 * ui-icons-actions-lists criterion 4: checks a list row `link` holds exactly
 * one decorative `svg` with `lucideClass`, stroked in `accent` (a token hex,
 * as the `Icon` `color` prop passes it), as the first child of `nameElement`,
 * which must be inside `link`. Returns the `svg`.
 */
export function expectRowIcon(
  link: HTMLElement,
  nameElement: HTMLElement,
  lucideClass: string,
  accent: string,
): SVGSVGElement {
  const svgs = link.querySelectorAll("svg");
  expect(svgs).toHaveLength(1);
  const [svg] = svgs;
  expect(link.contains(nameElement)).toBe(true);
  expect(nameElement.firstChild).toBe(svg);
  expect(svg.classList.contains(lucideClass)).toBe(true);
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(svg.getAttribute("stroke")).toBe(accent);
  return svg;
}
