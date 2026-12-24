import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BackupSection from "@/components/BackupSection";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "./appShellContext";

// Helpers for tests of the import part of the Backup section.

export const UNCHANGED = "Your data hasn't changed.";
export const FAILED_TEXT = `Couldn't import the backup. Try again. ${UNCHANGED}`;
export const SUCCESS_TEXT =
  "Backup imported. Exercises: 2. Workouts: 2. Training sessions: 2. " +
  "Muscle groups: 1.";

export function renderImport(db: StorvaDatabase | null) {
  const user = userEvent.setup();
  const view = render(withAppShell(<BackupSection />, { db }));
  const input =
    view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { user, input, ...view };
}

export const jsonFile = (content: unknown, name = "backup.json") =>
  new File(
    [typeof content === "string" ? content : JSON.stringify(content)],
    name,
  );

export const importButton = () =>
  screen.getByRole("button", { name: "Import" });
export const replaceButton = () =>
  screen.getByRole("button", { name: "Replace all data" });
export const findReplaceButton = () =>
  screen.findByRole("button", { name: "Replace all data" });

/** The app's own log lines; React's warnings also reach the console. */
export function logLines(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls
    .map(([line]) => String(line))
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as { context: Record<string, unknown> });
}
