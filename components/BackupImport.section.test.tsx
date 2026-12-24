import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import {
  backupFile,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  findReplaceButton,
  importButton,
  jsonFile,
  renderImport,
} from "@/testing/importScreen";

const databases = testDatabaseFactory("storva-import-section");
const EXPLANATION =
  "Import replaces everything on this device with a backup file. It can't be undone, so " +
  "export first if you want to keep what is here.";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("the import part of Settings (data-import criterion 6)", () => {
  it("comes after Export, with its text and an icon-free button", () => {
    renderImport(databases.open());
    const section = screen.getByRole("region", { name: "Backup" });
    const exportButton = screen.getByRole("button", { name: "Export" });
    const text = screen.getByText(EXPLANATION);

    expect(section.contains(importButton())).toBe(true);
    expect(exportButton.compareDocumentPosition(text)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(text.compareDocumentPosition(importButton())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(importButton().querySelector("svg")).toBeNull();
    expect(importButton().style.minHeight).toBe(`${sizing.touchTarget}px`);
  });

  it("announces the result in a polite region that was there from the start", async () => {
    const view = renderImport(databases.open());
    const regions = view.container.querySelectorAll('[aria-live="polite"]');
    expect(regions).toHaveLength(2);
    expect(regions[1].textContent).toBe("");

    await view.user.upload(view.input, jsonFile(backupFile()));
    await view.user.click(await findReplaceButton());

    await screen.findByText(/^Backup imported\./);
    expect(regions[1].textContent).toMatch(/^Backup imported\./);
    expect(regions[1].isConnected).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("clears the previous message when another file is chosen", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const view = renderImport(databases.open());
    await view.user.upload(view.input, jsonFile("{}"));
    await screen.findByRole("alert");

    await view.user.upload(view.input, jsonFile(backupFile()));
    await findReplaceButton();

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the hidden file input away from keyboard and screen reader", async () => {
    const view = renderImport(databases.open());

    expect(view.input.hidden).toBe(true);
    expect(view.input.accept).toBe("");
    expect(view.input.multiple).toBe(false);
    for (let tabs = 0; tabs < 4; tabs += 1) {
      await view.user.tab();
      expect(document.activeElement).not.toBe(view.input);
    }
  });

  it("opens the picker from the button", async () => {
    const view = renderImport(databases.open());
    const picker = vi.spyOn(view.input, "click");

    await view.user.click(importButton());

    expect(picker).toHaveBeenCalledTimes(1);
  });

  it("does nothing while the database is not ready", async () => {
    const view = renderImport(null);
    const picker = vi.spyOn(view.input, "click");

    await view.user.click(importButton());

    expect(importButton().getAttribute("aria-disabled")).toBe("true");
    expect(importButton().hasAttribute("disabled")).toBe(false);
    expect(picker).not.toHaveBeenCalled();
  });

  it("has no detectable violations with the dialog open", async () => {
    const db = databases.open();
    await seedBackupDatabase(db);
    const before = await storedData(db);
    const view = renderImport(db);

    await view.user.upload(view.input, jsonFile(backupFile()));
    await findReplaceButton();

    expect(await axe(view.container)).toHaveNoViolations();
    expect(await storedData(db)).toEqual(before);
  });
});
