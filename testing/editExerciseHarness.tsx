import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import EditExerciseScreen from "@/components/EditExerciseScreen";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "./appShellContext";
import { setSearchParams } from "./nextNavigation";

export const DELETE_UNREADABLE = "Delete exercise that can't be read";

/**
 * The edit screen under a `Home` link, as on its page, so a test can put focus
 * outside the screen. `goTo` changes the query under the mounted screen. The
 * test file mocks `next/navigation`.
 */
export function renderEditScreen(db: StorvaDatabase, query: string) {
  setSearchParams(query);
  const user = userEvent.setup();
  const page = () =>
    withAppShell(
      <main>
        <Link href="/">Home</Link>
        <h1>Edit exercise</h1>
        <EditExerciseScreen />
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
export async function unreadableState(): Promise<HTMLElement> {
  const label = await screen.findByText("Unreadable exercise");
  await act(async () => {});
  return label;
}

export function nameField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
}
