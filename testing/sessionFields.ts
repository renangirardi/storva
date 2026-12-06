import { fireEvent, screen, waitFor, within } from "@testing-library/react";

// Set and rest fields on the session screen sit behind a pencil
// (session-edit-sets-on-demand and session-edit-rest-on-demand, criterion 6).

type Scope = HTMLElement | undefined;

function queries(scope: Scope) {
  return scope ? within(scope) : screen;
}

const REST_FIELD = "Rest (seconds) for ";

/**
 * `Load (kg) for set 2 of Bench press` -> `Edit set 2 of Bench press`;
 * `Rest (seconds) for Bench press` -> `Edit rest for Bench press`.
 */
export function pencilNameFor(name: string): string {
  if (name.startsWith(REST_FIELD)) {
    return `Edit rest for ${name.slice(REST_FIELD.length)}`;
  }
  const at = name.indexOf("for ");
  if (at < 0) {
    throw new Error(`No "for " in the field name "${name}"`);
  }
  return `Edit ${name.slice(at + "for ".length)}`;
}

function query(name: string, scope: Scope): HTMLInputElement | null {
  return queries(scope).queryByRole<HTMLInputElement>("textbox", { name });
}

/** The textbox `name`, pressing its row's pencil first if it is hidden. */
export function openField(name: string, scope?: HTMLElement): HTMLInputElement {
  const shown = query(name, scope);
  if (shown) {
    return shown;
  }
  fireEvent.click(
    queries(scope).getByRole("button", { name: pencilNameFor(name) }),
  );
  return queries(scope).getByRole<HTMLInputElement>("textbox", { name });
}

/** `openField` for a screen that is still loading. */
export async function findOpenField(
  name: string,
  scope?: HTMLElement,
): Promise<HTMLInputElement> {
  const pencil = pencilNameFor(name);
  await waitFor(() => {
    if (!query(name, scope)) {
      queries(scope).getByRole("button", { name: pencil });
    }
  });
  return openField(name, scope);
}

/** The textbox `name` only if already shown; never opens a row. */
export function shownField(
  name: string,
  scope?: HTMLElement,
): HTMLInputElement {
  return queries(scope).getByRole<HTMLInputElement>("textbox", { name });
}
