import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import SettingsPage from "@/app/settings/page";
import { validateBackup } from "@/lib/backup/validateBackup";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import {
  EXPORTED_AT,
  lastExportAt,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import {
  exportButton,
  renderBackupSection,
  STARTED_TEXT,
} from "@/testing/backupScreen";
import { downloadedJson, spyOnDownloads } from "@/testing/downloadSpy";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { setDeviceClock } from "@/testing/sessionFixtures";
import { APP_VERSION } from "./appVersion";
import BackupSection from "./BackupSection";

const databases = testDatabaseFactory("storva-backup-section");
const zone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
let spy: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  spy = spyOnDownloads();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  spy.restore();
  process.env.TZ = zone;
  await databases.dispose();
});

async function exportOnce() {
  await userEvent.setup().click(exportButton());
  await screen.findByText(STARTED_TEXT);
}

describe("the exported file (data-export criterion 1)", () => {
  async function exportSeeded() {
    process.env.TZ = "America/Sao_Paulo";
    const db = databases.open();
    await seedBackupDatabase(db);
    const stored = await storedData(db);
    const meta = await db.meta.toArray();
    setDeviceClock(new Date(EXPORTED_AT));
    expect(new Date().getTimezoneOffset()).toBe(180);
    renderBackupSection(db);
    await exportOnce();
    return { db, stored, meta };
  }

  it("downloads one JSON file named with the local date", async () => {
    await exportSeeded();

    expect(spy.downloads.map((d) => d.fileName)).toEqual([
      "storva-backup-2026-12-24.json",
    ]);
    expect(spy.downloads[0].blob.type).toBe("application/json");
  });

  it("holds exactly format v1 and every record as stored, nothing from meta", async () => {
    const { stored } = await exportSeeded();

    const file = await downloadedJson(spy.downloads[0]);

    expect(Object.keys(file)).toEqual([
      "format",
      "schemaVersion",
      "exportedAt",
      "appVersion",
      "data",
    ]);
    expect(file).toEqual({
      format: "storva-export",
      schemaVersion: 1,
      exportedAt: EXPORTED_AT,
      appVersion: APP_VERSION,
      data: stored,
    });
    // The 11 seeded groups and the added one.
    expect(file.data.muscleGroups).toHaveLength(12);
    expect(JSON.stringify(file)).not.toContain("stays-on-device");
    expect(validateBackup(file).status).toBe("valid");
  });

  it("records exportedAt as lastExportAt and changes no other store", async () => {
    const { db, stored, meta } = await exportSeeded();

    await waitFor(async () => expect(await lastExportAt(db)).toBe(EXPORTED_AT));

    expect(await storedData(db)).toEqual(stored);
    expect(await db.meta.toArray()).toEqual(expect.arrayContaining(meta));
    expect(await db.meta.count()).toBe(meta.length + 1);
  });

  it("makes no network request", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    const xhr = vi.spyOn(XMLHttpRequest.prototype, "send");
    const beacon = vi.fn();
    vi.stubGlobal("navigator", { sendBeacon: beacon });
    await exportSeeded();

    expect(fetch).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
  });

  it("is valid with four empty arrays from an empty database", async () => {
    const db = databases.open();
    await db.muscleGroups.clear();
    renderBackupSection(db);

    await exportOnce();

    const file = await downloadedJson(spy.downloads[0]);
    expect(file.data).toEqual({
      exercises: [],
      workouts: [],
      workoutSessions: [],
      muscleGroups: [],
    });
    expect(validateBackup(file).status).toBe("valid");
  });

  it("carries the version text /settings shows", async () => {
    const db = databases.open();
    render(withAppShell(<SettingsPage />, { db }));

    await exportOnce();

    const file = await downloadedJson(spy.downloads[0]);
    expect(
      screen.getByRole("region", { name: "Storage and offline" }).textContent,
    ).toContain(file.appVersion);
  });

  it("also exports under React's StrictMode", async () => {
    const db = databases.open();
    render(<StrictMode>{withAppShell(<BackupSection />, { db })}</StrictMode>);

    await exportOnce();

    expect(spy.downloads).toHaveLength(1);
  });
});

describe("the Backup section", () => {
  it("shows its heading, explanation and an icon-free Export button", () => {
    renderBackupSection(databases.open());

    const section = screen.getByRole("region", { name: "Backup" });
    expect(section.id).toBe("backup");
    expect(section.textContent).toContain(
      "Save all your data to a file on this device. Keep a copy somewhere else too.",
    );
    expect(exportButton().querySelector("svg")).toBeNull();
    expect(exportButton().style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(exportButton().getAttribute("aria-disabled")).toBe("false");
  });

  it("does nothing while the database is not ready", async () => {
    const { user } = renderBackupSection(null);

    await user.click(exportButton());

    expect(exportButton().getAttribute("aria-disabled")).toBe("true");
    expect(exportButton().hasAttribute("disabled")).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(spy.downloads).toEqual([]);
  });

  it("announces success in a polite live region that was there before the tap", async () => {
    const { container, user } = renderBackupSection(databases.open());
    const region = container.querySelector('[aria-live="polite"]');
    expect(region?.textContent).toBe("");

    await user.click(exportButton());

    await waitFor(() => expect(region?.textContent).toBe(STARTED_TEXT));
    expect(region?.isConnected).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(exportButton());
  });

  it("has no detectable accessibility violations, before and after exporting", async () => {
    const { container } = renderBackupSection(databases.open());
    expect(await axe(container)).toHaveNoViolations();

    await exportOnce();

    expect(await axe(container)).toHaveNoViolations();
  });
});
