import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import EditWorkoutScreen from "@/components/EditWorkoutScreen";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "./appShellContext";
import { setSearchParams } from "./nextNavigation";

export const DELETE_UNREADABLE_WORKOUT = "Delete workout that can't be read";
export const UNREADABLE_WORKOUT_EXPLANATION =
  "storva can't read this workout, so it can't be edited or started. Nothing has been deleted.";

/**
 * The edit screen under a `Home` link, as on its page, so a test can put focus
 * outside the screen. `goTo` changes the query under the mounted screen. The
 * test file mocks `next/navigation`.
 */
export function renderWorkoutEditScreen(db: StorvaDatabase, query: string) {
  setSearchParams(query);
  const user = userEvent.setup();
  const page = () =>
    withAppShell(
      <main>
        <Link href="/">Home</Link>
        <h1>Edit workout</h1>
        <EditWorkoutScreen />
      </main>,
      { db },
    );
  const view = render(page());
  function goTo(next: string) {
    setSearchParams(next);
    view.rerender(page());
  }
  return { user, goTo, ...view };
}

/** Waits for the unreadable state, then lets its effects run. */
export async function unreadableWorkoutState(): Promise<HTMLElement> {
  const label = await screen.findByText("Unreadable workout");
  await act(async () => {});
  return label;
}

export function workoutNameField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
}

/** Records whether `Workout not found.` was ever rendered, even briefly. */
export function watchForWorkoutNotFound(container: Element) {
  const seen = { notFound: false };
  const observer = new MutationObserver(() => {
    seen.notFound ||= container.textContent!.includes("Workout not found.");
  });
  observer.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  return seen;
}
