import { act, fireEvent, screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { expect } from "vitest";

// Helpers for docs/features/focus-on-unavailable-controls.md. "Held" means
// that the action stays pending for at least two animation frames: jsdom only
// drops focus from a natively disabled button at its next frame.

type User = ReturnType<typeof userEvent.setup>;

/** Lets two animation frames pass, one after the other. */
export async function twoFrames(): Promise<void> {
  await act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

/** A promise the test settles when it has finished looking. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** The button is unavailable in the way that keeps focus. */
export function expectUnavailable(button: HTMLElement): void {
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(button.hasAttribute("disabled")).toBe(false);
}

export function expectBusyWithFocus(button: HTMLElement): void {
  expect(document.activeElement).toBe(button);
  expectUnavailable(button);
}

export function expectAvailable(button: HTMLElement): void {
  expect(button.hasAttribute("aria-disabled")).toBe(false);
  expect(button.hasAttribute("disabled")).toBe(false);
}

/** A click, Enter and Space on a button that already has focus. */
export async function activateAgain(user: User, button: HTMLElement) {
  await user.click(button);
  await user.keyboard("{Enter}");
  await user.keyboard(" ");
}

/** What a browser fires on Escape in a modal dialog (jsdom has none). */
export function pressEscape(): void {
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
}
