import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  PERSISTENCE_WARNING_TEXT,
  persistenceStateFor,
  withAppShell,
} from "@/testing/appShellContext";
import SettingsPage from "./page";
import { pageTitleStyle } from "@/styles/controls";
import { colors, spacing, typography } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { expectScreenNavIcons } from "@/testing/screenNav";

describe("SettingsPage", () => {
  it("colours its Settings title in the Settings accent (ui-palette-refresh criterion 5)", () => {
    render(withAppShell(<SettingsPage />));

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Settings");
    expect(title.style.color).toBe(toRgb(colors.accentSettings));
  });

  it("sizes and spaces its Settings title like every other area title (ui-palette-refresh fix F4)", () => {
    render(withAppShell(<SettingsPage />));
    const title = screen.getByRole("heading", { level: 1 });
    const [fontSize, lineHeight] = typography.scale["2xl"];

    expect(title.style.marginTop).toBe("0px");
    expect(title.style.marginRight).toBe("0px");
    expect(title.style.marginLeft).toBe("0px");
    expect(title.style.marginBottom).toBe(`${spacing.md}px`);
    expect(title.style.fontSize).toBe(`${fontSize}px`);
    expect(title.style.lineHeight).toBe(`${lineHeight}px`);

    const { container } = render(
      <h2 style={{ ...pageTitleStyle, color: colors.accentSettings }}>
        Reference
      </h2>,
    );
    const reference = container.querySelector("h2") as HTMLElement;
    expect(title.style.cssText).toBe(reference.style.cssText);
  });

  it("renders Settings as the single top-level heading", () => {
    render(withAppShell(<SettingsPage />));

    const headings = screen.getAllByRole("heading", { level: 1 });

    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Settings",
    ]);
  });

  it("links back to Home", () => {
    render(withAppShell(<SettingsPage />));

    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("shows the Storage and offline section", () => {
    render(withAppShell(<SettingsPage />));

    expect(
      screen.getByRole("region", { name: "Storage and offline" }),
    ).toBeTruthy();
  });

  it("says offline use is not ready before a service worker controls the page (criterion 6)", () => {
    render(withAppShell(<SettingsPage />, { offlineReady: false }));

    expect(
      screen.getByText("Not ready yet. Open storva once while online."),
    ).toBeTruthy();
  });

  it.each(["denied", "missing", "throwing"] as const)(
    "shows the persistence warning with no link or dismiss control when storage is not persisted (%s)",
    async (situation) => {
      const storagePersistence = await persistenceStateFor(situation);

      render(withAppShell(<SettingsPage />, { storagePersistence }));

      const warning = screen.getByRole("status");
      expect(warning.textContent).toBe(PERSISTENCE_WARNING_TEXT);
      expect(warning.querySelector("a, button")).toBeNull();
    },
  );

  it("shows no persistence warning when storage is persisted", async () => {
    const storagePersistence = await persistenceStateFor("granted");

    render(withAppShell(<SettingsPage />, { storagePersistence }));

    expect(screen.queryByText(PERSISTENCE_WARNING_TEXT)).toBeNull();
  });

  it("has no detectable accessibility violations", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    const { container } = render(
      withAppShell(<SettingsPage />, { storagePersistence }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<SettingsPage />));

    expectScreenNavIcons([["Home", "/"]]);
  });

  it("keeps exactly one Main navigation holding one Home link to / (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<SettingsPage />));

    const navs = screen.getAllByRole("navigation", { name: "Main" });

    expect(navs).toHaveLength(1);
    const links = within(navs[0]).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toBe("Home");
    expect(links[0].getAttribute("href")).toBe("/");
  });
});
