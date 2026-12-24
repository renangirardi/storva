import { fireEvent, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backupFile, writeDamaged } from "@/testing/backupFixtures";
import {
  chooseFile,
  click,
  expectWorks,
  seedFlows,
  settle as settleAll,
} from "@/testing/backupFlows";
import { exportButton } from "@/testing/backupScreen";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { importButton, jsonFile, renderImport } from "@/testing/importScreen";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import { snapshotStores } from "@/testing/unreadableHistoryFixtures";

const databases = testDatabaseFactory("storva-backup-exclusive");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  await databases.dispose();
});

/** A damaged record, so the export asks first; reads wait until released. */
async function held() {
  const db = databases.open();
  await writeDamaged(db, "exercises", { id: "exclusive" });
  const view = renderImport(db);
  const hold = await holdStore(db.name, "exercises");
  return { db, hold, ...view };
}

/** Queued behind the flows' reads, so both have had their turn. */
const settle = (db: ReturnType<typeof databases.open>) =>
  act(async () => {
    await db.transaction("rw", db.exercises, () => db.exercises.count());
  });

const disabled = (button: HTMLElement) => button.getAttribute("aria-disabled");

describe("export and import exclude each other (data-import criterion 6)", () => {
  it("ignores a file chosen while the export still reads", async () => {
    const { db, hold, user, input } = await held();

    await user.click(exportButton());
    expect(disabled(importButton())).toBe("true");
    await user.upload(input, jsonFile(backupFile()));

    await act(() => hold.release());
    await screen.findByRole("dialog");
    await settle(db);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Replace all data" })).toBe(
      null,
    );
  });

  it("ignores Export while a chosen file is checked", async () => {
    const { db, hold, user, input } = await held();

    await user.upload(input, jsonFile(backupFile()));
    expect(disabled(exportButton())).toBe("true");
    await user.click(exportButton());

    await act(() => hold.release());
    await screen.findByRole("dialog");
    await settle(db);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Export without them" })).toBe(
      null,
    );
  });
});

/** Both taps land before React redraws either button. */
const together = (first: () => void, second: () => void) =>
  act(() => {
    first();
    second();
  });

describe("two taps before a redraw (data-import criterion 6)", () => {
  it.each([
    ["the Import button", () => click("Import")],
    ["a chosen file", (input: HTMLInputElement) => chooseFile(input)],
  ])("lets Export win over %s", async (_, second) => {
    const db = await seedFlows(databases.open(), true);
    const { input } = renderImport(db);
    const picker = vi.spyOn(input, "click");
    const read = vi.spyOn(FileReader.prototype, "readAsText");

    together(
      () => click("Export"),
      () => second(input),
    );
    await screen.findByRole("button", { name: "Export without them" });
    await settleAll(db);

    expect(picker).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("lets a chosen file win over Export", async () => {
    const db = await seedFlows(databases.open(), true);
    const { input } = renderImport(db);
    const read = spyOnStore("exercises", "getAll");

    together(
      () => chooseFile(input),
      () => click("Export"),
    );
    await screen.findByRole("button", { name: "Replace all data" });
    await settleAll(db);

    expect(read.calls).toBe(0);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
});

describe("a picker left open while Export is tapped (data-import criterion 6)", () => {
  it.each(["reads", "asks"])(
    "reads and writes nothing while Export %s, then takes the same file",
    async (moment) => {
      const db = await seedFlows(databases.open(), true);
      const before = await snapshotStores(db);
      const { user, input } = renderImport(db);
      const picker = vi.spyOn(input, "click");
      const read = vi.spyOn(FileReader.prototype, "readAsText");
      const file = jsonFile(backupFile());
      const hold = await holdStore(db.name, "exercises");

      await user.click(importButton());
      expect(picker).toHaveBeenCalledTimes(1);
      fireEvent.click(exportButton());
      if (moment === "asks") {
        await act(() => hold.release());
        await screen.findByRole("dialog");
      }
      await user.upload(input, file);

      expect(read).not.toHaveBeenCalled();
      if (moment === "reads") await act(() => hold.release());
      await screen.findByRole("button", { name: "Export without them" });
      await settleAll(db);
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      expect(await snapshotStores(db)).toEqual(before);

      click("Cancel");
      await user.upload(input, file);
      await screen.findByRole("button", { name: "Replace all data" });
      expect(read).toHaveBeenCalledTimes(1);
      click("Cancel");
      await expectWorks("export", { user, input } as never, true);
    },
  );
});
