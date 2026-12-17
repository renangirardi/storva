import { vi } from "vitest";

/** Moves the faked clock without firing any interval. */
export function setSystemTimeFor(ms: number) {
  vi.setSystemTime(ms);
}
