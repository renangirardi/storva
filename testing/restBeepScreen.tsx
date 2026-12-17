import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  FakeAudioContext,
  installFakeAudioContext,
} from "@/testing/fakeAudioContext";
import { resetNavigation } from "@/testing/nextNavigation";
import { SAME_DAY, seedPushDaySession } from "@/testing/sessionFixtures";
import { resetPageBeeper } from "@/testing/pageBeeperReset";
import SessionScreen from "@/components/SessionScreen";

// Shared setup for the rest-timer-beep screen tests, against a real database.
// Only the clock and intervals are faked, so the database keeps working.

const databases = testDatabaseFactory("storva-rest-beep-test");
export const START = 1_000_000;
export const ENDS_AT = 1_090_000;

let restoreAudio: () => void;
let visibility: "visible" | "hidden";
let warn: ReturnType<typeof vi.spyOn>;
export let vibrate: ReturnType<typeof vi.fn>;

export function setUpBeepScreen() {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(SAME_DAY);
  restoreAudio = installFakeAudioContext();
  resetPageBeeper();
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
  vibrate = vi.fn();
  Object.defineProperty(navigator, "vibrate", {
    configurable: true,
    value: vibrate,
  });
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
}

export async function tearDownBeepScreen() {
  vi.useRealTimers();
  restoreAudio();
  vi.restoreAllMocks();
  delete (document as unknown as Record<string, unknown>).visibilityState;
  delete (navigator as unknown as Record<string, unknown>).vibrate;
  resetNavigation();
  await databases.dispose();
}

// The screen mounts hidden, under the seed's date, and the page comes to the
// foreground once the clock is at START, so "visible since" is START.
export async function renderScreen({ visible = true } = {}) {
  visibility = "hidden";
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const view = render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  vi.setSystemTime(START);
  if (visible) {
    setVisibility("visible");
  }
  return { db, user, ...view, ...seeded };
}

export const bar = () => screen.getByRole("group", { name: "Rest timer" });
export const startButton = () =>
  within(bar()).getByRole<HTMLButtonElement>("button", { name: "Start rest" });
export const stopButton = () =>
  within(bar()).getByRole<HTMLButtonElement>("button", { name: "Stop rest" });
export const status = () => within(bar()).getByRole("status");
export const contexts = () => FakeAudioContext.instances;
export const oscillators = () =>
  contexts().flatMap((context) => context.oscillators);
export const beepWarnings = () =>
  warn.mock.calls.filter((call: unknown[]) =>
    String(call[0]).includes("Rest timer beep unavailable"),
  );

export function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

export function setVisibility(next: "visible" | "hidden") {
  visibility = next;
  act(() => {
    fireEvent(document, new Event("visibilitychange"));
  });
}

export async function markBenchDone(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("button", { name: "Mark exercise done, Bench press" }),
  );
}
