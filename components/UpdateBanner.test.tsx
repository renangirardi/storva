import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import UpdateBanner from "./UpdateBanner";

/** WCAG relative luminance of an `rgb(r, g, b)` or `#rrggbb` colour. */
function luminance(color: string): number {
  const channels = color.startsWith("#")
    ? [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
    : (color.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  const [r, g, b] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function renderBanner() {
  const onReload = vi.fn();
  const onLater = vi.fn();
  const view = render(<UpdateBanner onReload={onReload} onLater={onLater} />);
  return { ...view, onReload, onLater };
}

describe("UpdateBanner", () => {
  it("announces the new version in a status region", () => {
    renderBanner();

    expect(screen.getByRole("status").textContent).toContain(
      "A new version of storva is ready.",
    );
  });

  it("offers exactly a Reload and a Later button, both native buttons", () => {
    renderBanner();

    const buttons = screen.getAllByRole("button");

    expect(buttons.map((button) => button.textContent)).toEqual([
      "Reload",
      "Later",
    ]);
    expect(buttons.every((button) => button.tagName === "BUTTON")).toBe(true);
  });

  it("calls onReload when Reload is tapped, and nothing else", async () => {
    const { onReload, onLater } = renderBanner();

    await userEvent.click(screen.getByRole("button", { name: "Reload" }));

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onLater).not.toHaveBeenCalled();
  });

  it("calls onLater when Later is tapped, and does not reload", async () => {
    const { onReload, onLater } = renderBanner();

    await userEvent.click(screen.getByRole("button", { name: "Later" }));

    expect(onLater).toHaveBeenCalledTimes(1);
    expect(onReload).not.toHaveBeenCalled();
  });

  it("can be operated from the keyboard", async () => {
    const user = userEvent.setup();
    const { onLater } = renderBanner();

    await user.tab();
    await user.tab();
    await user.keyboard("{Enter}");

    expect(onLater).toHaveBeenCalledTimes(1);
  });

  // jsdom axe cannot compute contrast, so the banner's boundary is checked
  // here: as a floating surface it needs a border of at least 3:1 (WCAG
  // 1.4.11) against both its own fill and the page behind it.
  it.each([
    ["its own surface", colors.surface],
    ["the page background", colors.background],
  ])(
    "draws its boundary with at least 3:1 contrast against %s",
    (_label, neighbour) => {
      renderBanner();

      const borderColor = screen.getByRole("status").style.borderColor;

      expect(borderColor).not.toBe("");
      expect(contrastRatio(borderColor, neighbour)).toBeGreaterThanOrEqual(3);
    },
  );

  it("bounds the banner and its Later button with borderStrong (ui-palette-refresh criterion 3)", () => {
    renderBanner();

    expect(screen.getByRole("status").style.borderColor).toBe(
      toRgb(colors.borderStrong),
    );
    expect(
      screen.getByRole("button", { name: "Later" }).style.borderColor,
    ).toBe(toRgb(colors.borderStrong));
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = renderBanner();

    expect(await axe(container)).toHaveNoViolations();
  });
});
