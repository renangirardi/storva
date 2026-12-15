import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import HomePage from "@/app/page";
import { colors, radius, spacing, typography } from "@/styles/tokens";
import { contrastRatio, toRgb } from "@/testing/colors";
import HomeTitle from "./HomeTitle";

const TAGLINE = "Your personal, offline workout tracker.";
const TILE_SIZE = typography.scale["2xl"][1];

function renderTitle(): HTMLElement {
  render(<HomeTitle />);
  return screen.getByRole("heading", { level: 1 });
}

describe("HomeTitle (home-title-refresh)", () => {
  describe("criterion 1: description removed", () => {
    it("shows no element containing the old tagline on Home", () => {
      const { container } = render(<HomePage />);

      expect(screen.queryByText(TAGLINE, { exact: false })).toBeNull();
      expect(container.textContent).not.toContain(TAGLINE);
    });

    it("has no paragraph between the h1 and the next section", () => {
      render(<HomePage />);

      const h1 = screen.getByRole("heading", { level: 1 });

      expect(h1.nextElementSibling?.tagName).not.toBe("P");
    });
  });

  describe("criterion 2: one h1, same accessible name", () => {
    it("renders exactly one h1 on Home named storva with no colour of its own", () => {
      render(<HomePage />);

      const h1s = screen.getAllByRole("heading", { level: 1 });

      expect(h1s).toHaveLength(1);
      expect(h1s[0].textContent).toBe("storva");
      expect(screen.getByRole("heading", { level: 1, name: "storva" })).toBe(
        h1s[0],
      );
      expect(h1s[0].style.color).toBe("");
    });

    it("lays the title out as a centred flex row with the token gap, margin and size", () => {
      const h1 = renderTitle();

      expect(h1.style.display).toBe("flex");
      expect(h1.style.alignItems).toBe("center");
      expect(h1.style.gap).toBe(`${spacing.sm}px`);
      expect(h1.style.marginBottom).toBe(`${spacing.md}px`);
      expect(h1.style.fontSize).toBe(`${typography.scale["2xl"][0]}px`);
      expect(h1.style.textTransform).toBe("");
    });
  });

  describe("criterion 3: brand mark", () => {
    it("holds exactly one decorative lucide-activity svg without title or label", () => {
      const h1 = renderTitle();

      const svgs = h1.querySelectorAll("svg");

      expect(svgs).toHaveLength(1);
      const svg = svgs[0];
      expect(svg.classList.contains("lucide-activity")).toBe(true);
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.querySelector("title")).toBeNull();
      expect(svg.hasAttribute("aria-label")).toBe(false);
    });

    it("puts the svg in an aria-hidden tile that is the h1's first child", () => {
      const h1 = renderTitle();

      const tile = h1.firstElementChild as HTMLElement;

      expect(tile.getAttribute("aria-hidden")).toBe("true");
      expect(tile.contains(h1.querySelector("svg"))).toBe(true);
    });

    it("styles the tile with the primary fill, control radius, fixed square size and no shrink", () => {
      const h1 = renderTitle();

      const tile = h1.firstElementChild as HTMLElement;

      expect(tile.style.backgroundColor).toBe(toRgb(colors.primary));
      expect(tile.style.borderRadius).toBe(`${radius.control}px`);
      expect(tile.style.width).toBe(`${TILE_SIZE}px`);
      expect(tile.style.height).toBe(`${TILE_SIZE}px`);
      expect(tile.style.flexShrink).toBe("0");
    });

    it("draws the icon stroke in the text colour", () => {
      const h1 = renderTitle();

      const svg = h1.querySelector("svg") as SVGSVGElement;

      expect(svg.getAttribute("stroke")).toBe(colors.text);
    });

    it("keeps the wordmark as the text after the tile, in lowercase", () => {
      const h1 = renderTitle();

      expect(h1.lastChild?.nodeType).toBe(Node.TEXT_NODE);
      expect(h1.lastChild?.textContent).toBe("storva");
    });

    it("keeps everything inside the title unfocusable", () => {
      const h1 = renderTitle();

      expect(
        h1.querySelectorAll("a, button, input, select, textarea, [tabindex]"),
      ).toHaveLength(0);
    });

    it("reaches the first Main link before anything in the title when tabbing", () => {
      render(<HomePage />);

      const h1 = screen.getByRole("heading", { level: 1 });
      const focusable = Array.from(
        document.querySelectorAll<HTMLElement>("a[href], button, [tabindex]"),
      );

      expect(focusable.length).toBeGreaterThan(0);
      expect(focusable.some((el) => h1.contains(el))).toBe(false);
      const nav = screen.getByRole("navigation", { name: "Main" });
      expect(within(nav).getAllByRole("link")[0].textContent).toBe("Workouts");
    });

    it("keeps Home's order below the title: nav after the h1", () => {
      render(<HomePage />);

      const h1 = screen.getByRole("heading", { level: 1 });
      const nav = screen.getByRole("navigation", { name: "Main" });

      expect(
        h1.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe("criterion 4: contrast", () => {
    it("gives the wordmark at least 4.5:1 (text on background)", () => {
      expect(
        contrastRatio(colors.text, colors.background),
      ).toBeGreaterThanOrEqual(4.5);
    });

    it("gives the icon at least 3:1 on its tile (text on primary)", () => {
      expect(contrastRatio(colors.text, colors.primary)).toBeGreaterThanOrEqual(
        3,
      );
    });

    it("gives the tile edge at least 3:1 on the page (primary on background)", () => {
      expect(
        contrastRatio(colors.primary, colors.background),
      ).toBeGreaterThanOrEqual(3);
    });
  });

  describe("criterion 6: no regression", () => {
    it("has no axe violations for the title alone", async () => {
      const { container } = render(<HomeTitle />);

      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
