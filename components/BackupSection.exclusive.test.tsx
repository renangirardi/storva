import { screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backupFile, writeDamaged } from "@/testing/backupFixtures";
import { exportButton } from "@/testing/backupScreen";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { importButton, jsonFile, renderImport } from "@/testing/importScreen";
import { holdStore } from "@/testing/rawIndexedDb";

const databases = testDatabaseFactory("storva-backup-exclusive");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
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
