import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import PersistenceWarning from "@/components/PersistenceWarning";
import { persistenceStateFor, withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import SettingsPage from "./page";

const databases = testDatabaseFactory("storva-settings-backup");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("the Backup section on /settings (data-export criterion 6)", () => {
  it("sits between Muscle groups and Storage and offline", () => {
    render(withAppShell(<SettingsPage />));

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Muscle groups", "Backup", "Storage and offline"]);
  });

  it("is what Home's Go to Backup link points at", async () => {
    const storagePersistence = await persistenceStateFor("denied");
    render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence,
      }),
    );
    const href = screen
      .getByRole("link", { name: "Go to Backup" })
      .getAttribute("href") as string;

    render(withAppShell(<SettingsPage />));

    const [path, id] = href.split("#");
    expect(path).toBe("/settings");
    expect(document.getElementById(id)).toBe(
      screen.getByRole("region", { name: "Backup" }),
    );
  });

  it("keeps the whole page free of detectable accessibility violations", async () => {
    const db = databases.open();

    const { container } = render(withAppShell(<SettingsPage />, { db }));

    expect(await axe(container)).toHaveNoViolations();
  });
});
