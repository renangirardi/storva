import { render, screen } from "@testing-library/react";
import Link from "next/link";
import userEvent from "@testing-library/user-event";
import { describe, expect, expectTypeOf, it } from "vitest";
import { axe } from "vitest-axe";
import { colors, sizing } from "@/styles/tokens";
import Icon, { type IconName } from "./Icon";

// ui-icons-navigation, Scope item 2: each role name and the lucide icon it
// renders. Later features add names but never remap these (Edge cases).
const ICON_CLASSES = [
  ["home", "lucide-house"],
  ["back", "lucide-arrow-left"],
  ["workouts", "lucide-clipboard-list"],
  ["exercises", "lucide-dumbbell"],
  ["history", "lucide-history"],
  ["settings", "lucide-settings"],
  ["edit", "lucide-pencil"],
] as const satisfies readonly (readonly [IconName, string])[];

/** The single `svg` an `Icon` renders, failing if there is not exactly one. */
function renderIcon(element: React.ReactElement): SVGSVGElement {
  const { container } = render(element);
  const svgs = container.querySelectorAll("svg");
  expect(svgs).toHaveLength(1);
  return svgs[0];
}

describe("Icon (ui-icons-navigation criterion 2)", () => {
  it.each(ICON_CLASSES)(
    "renders %s as exactly one svg carrying the %s class",
    (name, lucideClass) => {
      const svg = renderIcon(<Icon name={name} />);

      expect(svg.classList.contains(lucideClass)).toBe(true);
    },
  );

  it.each(ICON_CLASSES)(
    "keeps %s decorative: aria-hidden, no title, no aria-label, no tabindex",
    (name) => {
      const svg = renderIcon(<Icon name={name} />);

      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.querySelector("title")).toBeNull();
      expect(svg.hasAttribute("aria-label")).toBe(false);
      expect(svg.hasAttribute("aria-labelledby")).toBe(false);
      expect(svg.hasAttribute("tabindex")).toBe(false);
    },
  );

  it.each(ICON_CLASSES)("sizes %s at sizing.icon wide and tall", (name) => {
    const svg = renderIcon(<Icon name={name} />);

    expect(svg.getAttribute("width")).toBe(String(sizing.icon));
    expect(svg.getAttribute("height")).toBe(String(sizing.icon));
  });

  it("sets sizing.icon to 20 px", () => {
    expect(sizing.icon).toBe(20);
  });

  it.each(ICON_CLASSES)(
    "strokes %s in currentColor when no color is given",
    (name) => {
      const svg = renderIcon(<Icon name={name} />);

      expect(svg.getAttribute("stroke")).toBe("currentColor");
    },
  );

  it("strokes in the given colour when color is colors.accentHistory", () => {
    const svg = renderIcon(
      <Icon name="history" color={colors.accentHistory} />,
    );

    expect(svg.getAttribute("stroke")).toBe(colors.accentHistory);
  });

  it("passes axe as a link holding an icon and a text label", async () => {
    const { container } = render(
      <Link href="/history">
        <Icon name="history" />
        History
      </Link>,
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it("leaves a link's accessible name and text to its label alone", () => {
    render(
      <Link href="/">
        <Icon name="home" />
        Home
      </Link>,
    );

    const link = screen.getByRole("link", { name: "Home" });
    expect(link.textContent).toBe("Home");
  });

  it("is skipped by Tab: focus goes to the link, then leaves it", async () => {
    const user = userEvent.setup();
    render(
      <Link href="/">
        <Icon name="home" />
        Home
      </Link>,
    );

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("link"));

    await user.tab();
    expect(document.activeElement).toBe(document.body);
  });

  it("holds no text, so it adds nothing to a link's textContent (edge case)", () => {
    for (const [name] of ICON_CLASSES) {
      const svg = renderIcon(<Icon name={name} />);
      expect(svg.textContent).toBe("");
    }
  });

  it("does not shrink in a flex row on a narrow screen (edge case)", () => {
    const svg = renderIcon(<Icon name="back" />);

    expect(svg.style.flexShrink).toBe("0");
  });

  it("keeps the seven role names and rejects lucide names (edge case: unknown names)", () => {
    expectTypeOf<
      | "home"
      | "back"
      | "workouts"
      | "exercises"
      | "history"
      | "settings"
      | "edit"
    >().toExtend<IconName>();
    expectTypeOf<"pencil">().not.toExtend<IconName>();
    expectTypeOf<"house">().not.toExtend<IconName>();
    expectTypeOf<string>().not.toExtend<IconName>();
  });
});
