import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  PERSISTENCE_WARNING_TEXT,
  persistenceStateFor,
  withAppShell,
} from "@/testing/appShellContext";
import SettingsPage from "./page";

describe("SettingsPage", () => {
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
});
