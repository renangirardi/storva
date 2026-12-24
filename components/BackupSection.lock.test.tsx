import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { lastExportAt } from "@/testing/backupFixtures";
import {
  buttonOf,
  chooseFile,
  click,
  disabled,
  expectWorks,
  LOCKED_STATES,
  otherThan,
  seedFlows,
  settle,
} from "@/testing/backupFlows";
import { STARTED_TEXT } from "@/testing/backupScreen";
import { spyOnDownloads } from "@/testing/downloadSpy";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { renderImport } from "@/testing/importScreen";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";

const databases = testDatabaseFactory("storva-backup-lock");
let downloads: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  downloads = spyOnDownloads();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  downloads.restore();
  await databases.dispose();
});

async function reach(state: (typeof LOCKED_STATES)[number]) {
  const db = await seedFlows(databases.open(), state.damaged);
  const view = renderImport(db);
  const release = await state.reach(db, view);
  return { db, view, release };
}

describe("the other flow while one is busy (data-import criterion 6)", () => {
  it.each(LOCKED_STATES)(
    "is aria-disabled, focusable, inert and axe clean while $name",
    async (state) => {
      const { view } = await reach(state);
      const other = otherThan(state.flow);
      const button = buttonOf(other);
      const picker = vi.spyOn(view.input, "click");
      const read = spyOnStore("exercises", "getAll");

      expect(disabled(other)).toBe("true");
      expect(button.hasAttribute("disabled")).toBe(false);
      button.focus();
      expect(document.activeElement).toBe(button);
      await view.user.click(button);

      expect(picker).not.toHaveBeenCalled();
      expect(read.calls).toBe(0);
      expect(await axe(view.container)).toHaveNoViolations();
    },
  );
});

describe("leaving /settings and returning (data-import criterion 6)", () => {
  it.each(LOCKED_STATES)(
    "has both buttons available after leaving while $name",
    async (state) => {
      const { db, view, release } = await reach(state);
      view.unmount();

      // Back before the old work has ended, then again once it has.
      const back = renderImport(db);
      expect([disabled("export"), disabled("import")]).toEqual([
        "false",
        "false",
      ]);
      await release();
      await settle(db);

      await expectWorks("export", back, state.damaged);
      await expectWorks("import", back);
    },
  );
});

describe("Import while lastExportAt is saved (data-import criterion 6)", () => {
  it("stays unavailable until the date is stored", async () => {
    const db = await seedFlows(databases.open());
    const view = renderImport(db);
    const hold = await holdStore(db.name, "meta");
    const picker = vi.spyOn(view.input, "click");
    const read = vi.spyOn(FileReader.prototype, "readAsText");

    click("Export");
    await screen.findByText(STARTED_TEXT);

    expect(disabled("import")).toBe("true");
    click("Import");
    chooseFile(view.input);
    expect(picker).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();

    await hold.release();
    await waitFor(() => expect(disabled("import")).toBe("false"));
    expect(await lastExportAt(db)).toBeDefined();
    await expectWorks("import", view);
  });

  it("is available again when saving the date fails", async () => {
    const db = await seedFlows(databases.open());
    const view = renderImport(db);
    const put = spyOnStore("meta", "put", () => true);

    click("Export");
    expect(disabled("import")).toBe("true");
    await screen.findByText(STARTED_TEXT);
    await waitFor(() => expect(disabled("import")).toBe("false"));

    expect(put.failures).toBe(1);
    expect(await lastExportAt(db)).toBeUndefined();
    await expectWorks("import", view);
  });
});
