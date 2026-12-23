import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import HomeSessionSection from "@/components/HomeSessionSection";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "./appShellContext";

// Helpers for tests of Home's session area with unreadable workouts. The
// calling test file declares `vi.mock("next/navigation", ...)` itself.

export const DELETE_UNREADABLE = "Delete workout that can't be read";

export function renderHome(db: StorvaDatabase) {
  const view = render(withAppShell(<HomeSessionSection />, { db }));
  return { user: userEvent.setup(), ...view };
}

export const button = (name: string) => screen.getByRole("button", { name });

export const findButton = (name: string) =>
  screen.findByRole("button", { name });

export const h2 = (name: string) =>
  screen.getByRole("heading", { level: 2, name });

/** The section headings, in page order. */
export const headings = () =>
  screen
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);

/** Opens a confirmation dialog and lets its effects run. */
export async function openDialog(
  user: ReturnType<typeof userEvent.setup>,
  trigger: HTMLElement,
) {
  await user.click(trigger);
  const dialog = await screen.findByRole("dialog");
  await act(async () => {});
  return dialog;
}
