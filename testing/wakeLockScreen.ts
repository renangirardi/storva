import { screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { resetWakeLockWarning } from "@/lib/platform/screenWakeLock";
import { installFakeWakeLock } from "@/testing/fakeWakeLock";
import {
  bar,
  setUpBeepScreen,
  tearDownBeepScreen,
} from "@/testing/restBeepScreen";

export * from "@/testing/restBeepScreen";

// Shared setup for the rest-timer-wake-lock screen tests: the beep harness
// (real database, injected clock, fake intervals, controllable visibility)
// plus a fake `navigator.wakeLock` unless `supported` is false.

let restoreWakeLock: (() => void) | null = null;

export function setUpWakeLockScreen({ supported = true } = {}) {
  setUpBeepScreen();
  resetWakeLockWarning();
  if (!supported) {
    return null;
  }
  const { fake, restore } = installFakeWakeLock();
  restoreWakeLock = restore;
  return fake;
}

export async function tearDownWakeLockScreen() {
  restoreWakeLock?.();
  restoreWakeLock = null;
  await tearDownBeepScreen();
}

export const NOTICE_UNSUPPORTED = "Can't keep the screen on in this browser";
export const NOTICE_REFUSED = "Can't keep the screen on right now";

/** The notice line: the bar's `p` with `aria-live`. */
export function notice(): HTMLElement {
  const line = bar().querySelector<HTMLElement>("p[aria-live]");
  if (!line) {
    throw new Error("no notice line");
  }
  return line;
}

export const wakeLockWarnings = () =>
  vi
    .mocked(console.warn)
    .mock.calls.filter((call: unknown[]) =>
      String(call[0]).includes("Screen wake lock unavailable"),
    );

export const noAlert = () => screen.queryByRole("alert") === null;
export const statusCount = () => within(bar()).getAllByRole("status").length;
