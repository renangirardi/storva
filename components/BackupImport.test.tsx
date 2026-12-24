import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  backupFile,
  seedBackupDatabase,
  storedData,
} from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import BackupSection from "./BackupSection";

const databases = testDatabaseFactory("storva-backup-import");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function choose(text: string) {
  const db = databases.open();
  await seedBackupDatabase(db);
  const user = userEvent.setup();
  const view = render(withAppShell(<BackupSection />, { db }));
  const input = view.container.querySelector('input[type="file"]');
  await user.upload(input as HTMLInputElement, new File([text], "b.json"));
  return { db, user, ...view };
}

const importButton = () => screen.getByRole("button", { name: "Import" });

describe("importing a backup (data-import)", () => {
  it("asks first, then replaces the data and says so", async () => {
    const { db, user, container } = await choose(JSON.stringify(backupFile()));
    const cancel = await screen.findByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Replace all data" }));

    expect(await screen.findByText(/^Backup imported\./)).toBeTruthy();
    expect((await storedData(db)).muscleGroups).toHaveLength(1);
    expect(document.activeElement).toBe(importButton());
  });

  it("changes nothing on Cancel and returns focus to Import", async () => {
    const { db, user } = await choose(JSON.stringify(backupFile()));
    const before = await storedData(db);

    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(await storedData(db)).toEqual(before);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(importButton());
  });

  it("refuses a file that is not a backup with one warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await choose("not json");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This file isn't a storva backup, or it is incomplete. " +
        "Your data hasn't changed.",
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(["add", "clear"] as const)(
    "keeps the data and logs one error when %s fails",
    async (method) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { db, user } = await choose(JSON.stringify(backupFile()));
      const before = await storedData(db);
      const replace = await screen.findByRole("button", {
        name: "Replace all data",
      });
      spyOnStore("exercises", method, () => true);

      await user.click(replace);

      expect((await screen.findByRole("alert")).textContent).toContain(
        "Couldn't import the backup.",
      );
      expect(await storedData(db)).toEqual(before);
      // React's own `act` warnings also reach `console.error`.
      const logged = error.mock.calls
        .map(([line]) => String(line))
        .filter((line) => line.startsWith("{"));
      expect(logged).toEqual([
        expect.stringContaining('"errorName":"QuotaExceededError"'),
      ]);
      expect(document.activeElement).toBe(importButton());
    },
  );
});
