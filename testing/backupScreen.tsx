import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BackupSection from "@/components/BackupSection";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "./appShellContext";

export const STARTED_TEXT =
  "Backup download started. Check that it is in your Downloads.";
export const FAILED_TEXT = "Couldn't export your data. Try again.";
export const DAMAGE_MESSAGE =
  "Some of your data is damaged and can't go into the backup as it is. " +
  "Nothing will be deleted from this device.";

export function renderBackupSection(db: StorvaDatabase | null) {
  const user = userEvent.setup();
  const view = render(withAppShell(<BackupSection />, { db }));
  return { user, ...view };
}

export const exportButton = () =>
  screen.getByRole("button", { name: "Export" });
export const confirmButton = () =>
  screen.getByRole("button", { name: "Export without them" });
export const cancelButton = () =>
  screen.getByRole("button", { name: "Cancel" });
