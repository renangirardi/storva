import { render, waitFor } from "@testing-library/react";
import { expect } from "vitest";

// Waits shared by the tests that would otherwise read the screen before React
// has finished with it (docs/features/load-sensitive-tests.md).

/**
 * Runs the passive effects and cleanups React still has pending, for a test
 * that depends on one the DOM does not show. An empty `act` does not: those of
 * a render made outside `act` wait in React's scheduler. Rendering anything
 * runs them first.
 */
export function flushEffects(): void {
  const { container, unmount } = render(null);
  unmount();
  container.remove();
}

/** Waits until `query` finds nothing. */
export async function waitForGone(query: () => unknown): Promise<void> {
  await waitFor(() => expect(query()).toBeNull());
}
