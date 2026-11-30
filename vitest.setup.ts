import "fake-indexeddb/auto";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";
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
