import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { expectScreenNavIcons } from "@/testing/screenNav";
import { iconNavLinkStyle } from "@/styles/controls";
import { sizing, spacing } from "@/styles/tokens";
import ScreenNav from "./ScreenNav";

describe("ScreenNav (ui-icons-navigation criterion 4)", () => {
  it("puts a house before Home and an arrow before Back to exercises, keeping labels, hrefs and order", () => {
    render(
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/exercises", label: "Back to exercises" },
        ]}
      />,
    );

    expectScreenNavIcons([
      ["Home", "/"],
      ["Back to exercises", "/exercises"],
    ]);
  });

  it("styles each link with iconNavLinkStyle: centred, a touch target tall, spacing.sm from its icon", () => {
    render(<ScreenNav links={[{ href: "/", label: "Home" }]} />);

    const { style } = screen.getByRole("link", { name: "Home" });

    expect(iconNavLinkStyle.gap).toBe(spacing.sm);
    expect(style.display).toBe("inline-flex");
    expect(style.alignItems).toBe("center");
    expect(style.gap).toBe(`${spacing.sm}px`);
    expect(parseFloat(style.minHeight)).toBeGreaterThanOrEqual(
      sizing.touchTarget,
    );
  });

  it("keeps the wrapping row, so a long Back to label can move to a second line (edge case: narrow screens)", () => {
    render(
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/workouts", label: "Back to workouts" },
        ]}
      />,
    );

    const list = within(
      screen.getByRole("navigation", { name: "Main" }),
    ).getByRole("list");

    expect(list.style.flexWrap).toBe("wrap");
    for (const svg of list.querySelectorAll("svg")) {
      expect(svg.style.flexShrink).toBe("0");
      expect(svg.getAttribute("width")).toBe(String(sizing.icon));
    }
  });

  it("gives a Back to link without a Home link the arrow, not the house (edge case)", () => {
    render(
      <ScreenNav links={[{ href: "/history", label: "Back to history" }]} />,
    );

    expectScreenNavIcons([["Back to history", "/history"]]);
  });

  it("renders an empty Main nav with no link and no icon for no links (boundary)", () => {
    render(<ScreenNav links={[]} />);

    const nav = screen.getByRole("navigation", { name: "Main" });

    expect(within(nav).queryAllByRole("link")).toHaveLength(0);
    expect(nav.querySelector("svg")).toBeNull();
  });

  it("passes axe with a Home and a Back to link", async () => {
    const { container } = render(
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/history", label: "Back to history" },
        ]}
      />,
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
