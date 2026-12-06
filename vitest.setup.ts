import "fake-indexeddb/auto";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect } from "vitest";
import type { AxeMatchers } from "vitest-axe";
import * as axeMatchers from "vitest-axe/matchers";

// vitest-axe 0.1.0 still augments the pre-1.0 `Vi` namespace, which current
// Vitest no longer reads, so the matcher types are re-declared here.
declare module "vitest" {
  // Declaration merging requires the exact original type parameters.
  /* eslint-disable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars */
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends AxeMatchers {}
  /* eslint-enable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars */
}

expect.extend(axeMatchers);

afterEach(() => {
  cleanup();
});

// jsdom has no `scrollIntoView`. Moving on to the next exercise calls it
// (docs/features/session-scroll-to-next-exercise.md, Scope item 7), so before
// every test a fresh no-op is installed, replacing whatever an earlier test
// assigned or deleted; the test may then replace it or spy on it.
beforeEach(() => {
  if (typeof Element === "undefined") {
    return;
  }
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    writable: true,
    value: () => {},
  });
});
