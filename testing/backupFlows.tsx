import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { backupFile, seedBackupDatabase, writeDamaged } from "./backupFixtures";
import { exportButton, STARTED_TEXT } from "./backupScreen";
import { importButton, jsonFile, renderImport } from "./importScreen";
import { holdStore } from "./rawIndexedDb";

// Drives Export and Import of the Backup section to the states that lock it.

export type Flow = "export" | "import";
export type Screen = ReturnType<typeof renderImport>;

export const buttonOf = (flow: Flow) =>
  flow === "export" ? exportButton() : importButton();
export const otherThan = (flow: Flow): Flow =>
  flow === "export" ? "import" : "export";
export const disabled = (flow: Flow) =>
  buttonOf(flow).getAttribute("aria-disabled");

/** The fixture's records; with `damaged`, the export asks before it downloads. */
export async function seedFlows(db: StorvaDatabase, damaged = false) {
  await seedBackupDatabase(db);
  if (damaged) await writeDamaged(db, "exercises", { id: "flows-damaged" });
  return db;
}

/** Choosing a file, synchronously: nothing has read it when this returns. */
export function chooseFile(input: HTMLInputElement, content = backupFile()) {
  const file = jsonFile(content);
  // user-event reads `files.item` when the input is clicked again.
  const files = Object.assign([file], { item: () => file });
  fireEvent.change(input, { target: { files } });
}

export const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

export const escape = () =>
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );

/** Waits until everything queued behind a flow's reads and writes has run. */
export async function settle(db: StorvaDatabase) {
  const stores = [db.exercises, db.workouts, db.muscleGroups, db.meta];
  await act(async () => {
    await db.transaction("rw", [...stores, db.workoutSessions], () => {});
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

export interface LockedState {
  name: string;
  flow: Flow;
  damaged?: boolean;
  /** Brings the screen there and returns what lets held work go on. */
  reach: (db: StorvaDatabase, view: Screen) => Promise<() => Promise<void>>;
}

const nothingHeld = async () => {};

async function held(db: StorvaDatabase, store: string) {
  const hold = await holdStore(db.name, store);
  return () => act(() => hold.release());
}

export const LOCKED_STATES: LockedState[] = [
  {
    name: "Export reads",
    flow: "export",
    reach: async (db) => {
      const release = await held(db, "exercises");
      click("Export");
      return release;
    },
  },
  {
    name: "Export asks",
    flow: "export",
    damaged: true,
    reach: async () => {
      click("Export");
      await screen.findByRole("dialog");
      return nothingHeld;
    },
  },
  {
    name: "Export saves lastExportAt",
    flow: "export",
    reach: async (db) => {
      const release = await held(db, "meta");
      click("Export");
      await screen.findByText(STARTED_TEXT);
      return release;
    },
  },
  {
    name: "Import checks a file",
    flow: "import",
    reach: async (db, { input }) => {
      const release = await held(db, "exercises");
      chooseFile(input);
      return release;
    },
  },
  {
    name: "Import asks",
    flow: "import",
    reach: async (_, { input }) => {
      chooseFile(input);
      await screen.findByRole("dialog");
      return nothingHeld;
    },
  },
  {
    name: "Import replaces",
    flow: "import",
    reach: async (db, { input }) => {
      chooseFile(input);
      await screen.findByRole("dialog");
      const release = await held(db, "exercises");
      click("Replace all data");
      return release;
    },
  },
];

/** Both buttons look available, and `flow`'s does its work when tapped. */
export async function expectWorks(
  flow: Flow,
  { user, input }: Screen,
  damaged = false,
) {
  expect([disabled("export"), disabled("import")]).toEqual(["false", "false"]);
  if (flow === "export") {
    await user.click(exportButton());
    if (!damaged) {
      await screen.findByText(STARTED_TEXT);
      // The export stays busy until its date is saved.
      await waitFor(() =>
        expect([disabled("export"), disabled("import")]).toEqual([
          "false",
          "false",
        ]),
      );
      return;
    }
    await screen.findByRole("button", { name: "Export without them" });
  } else {
    const picker = vi.spyOn(input, "click");
    await user.click(importButton());
    expect(picker).toHaveBeenCalledTimes(1);
    picker.mockRestore();
    await user.upload(input, jsonFile(backupFile()));
    await screen.findByRole("button", { name: "Replace all data" });
  }
  click("Cancel");
}
