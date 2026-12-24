import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import SettingsPage from "./page";

describe("SettingsPage muscle groups section", () => {
  it("shows Muscle groups before Storage and offline, with the link", () => {
    render(withAppShell(<SettingsPage />));

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      "Muscle groups",
      "Backup",
      "Storage and offline",
    ]);
    const link = screen.getByRole("link", { name: "Manage muscle groups" });
    expect(link.getAttribute("href")).toBe("/settings/muscle-groups");
    expect(link.style.minHeight).toBe(`${sizing.touchTarget}px`);
  });

  it("keeps the link out of the Main navigation", () => {
    render(withAppShell(<SettingsPage />));

    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.textContent).not.toContain("Manage muscle groups");
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(withAppShell(<SettingsPage />));

    expect(await axe(container)).toHaveNoViolations();
  });
});
