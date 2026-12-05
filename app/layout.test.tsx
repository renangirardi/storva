import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { colors } from "@/styles/tokens";
import RootLayout, { viewport } from "./layout";

type Styled = ReactElement<{ style: Record<string, unknown> }>;

describe("RootLayout (ui-palette-refresh criterion 6)", () => {
  it("sets the browser theme colour from colors.background", () => {
    expect(viewport.themeColor).toBe(colors.background);
  });

  // Titles outside an area (Home, not-found, blocked database) set no colour
  // of their own, so they show the body's text colour, never an accent.
  it("paints the body in colors.text on colors.background", () => {
    const html = RootLayout({ children: null }) as ReactElement<{
      children: Styled;
    }>;
    const body = html.props.children;

    expect(body.type).toBe("body");
    expect(body.props.style).toMatchObject({
      backgroundColor: colors.background,
      color: colors.text,
    });
  });
});
