import { screen, within } from "@testing-library/react";
import { expect } from "vitest";

/**
 * ui-icons-navigation criterion 4: checks the rendered `ScreenNav` (the
 * `navigation` named `Main`) holds exactly `expected` links, as
 * `[label, href]` pairs in order. Each link's text and accessible name are
 * its label alone, and its first child is one decorative lucide `svg`:
 * `lucide-house` for the link to `/`, `lucide-arrow-left` for the others.
 */
export function expectScreenNavIcons(
  expected: readonly (readonly [label: string, href: string])[],
): void {
  const nav = within(screen.getByRole("navigation", { name: "Main" }));
  const links = nav.getAllByRole("link");

  expect(
    links.map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual(expected);

  for (const [label, href] of expected) {
    const link = nav.getByRole("link", { name: label });
    const svgs = link.querySelectorAll("svg");
    expect(svgs).toHaveLength(1);
    const [svg] = svgs;
    expect(link.firstChild).toBe(svg);
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(
      svg.classList.contains(
        href === "/" ? "lucide-house" : "lucide-arrow-left",
      ),
    ).toBe(true);
  }
}
