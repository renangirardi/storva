import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, vi } from "vitest";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import SessionScreen from "@/components/SessionScreen";
import { withAppShell } from "./appShellContext";
import { loadExercise, testDatabaseFactory } from "./exerciseFixtures";
import { resetNavigation } from "./nextNavigation";
import { openField } from "./sessionFields";
import {
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  sessionOf,
  setDeviceClock,
  withEntry,
} from "./sessionFixtures";
import { storedWorkout } from "./workoutFixtures";
import { flushEffects } from "./waits";

// The session screen with real saves, for session-scroll-to-next-exercise.
// Push day is Bench press (3 load sets) then Running (2 duration sets); the
// three-exercise session adds Overhead press (3 load sets).

export const SCROLL_DATABASE = "storva-session-scroll-test";
export const SESSIONS_STORE = "workout_sessions";
export const SAVE_FAILED = "Couldn't save your last change. Try again.";
const databases = testDatabaseFactory(SCROLL_DATABASE);

export type Change = (session: InProgressSession) => InProgressSession;

/** Bench press marked done with every set done; Running is current. */
export const benchDone: Change = (s) =>
  withEntry(s, 0, {
    done: true,
    sets: s.exercises[0].sets.map((set) => ({ ...set, done: true })),
  });

/** Call in `beforeEach`. */
export function startScrollTest(): void {
  setDeviceClock(SAME_DAY);
}

/** Call in `afterEach`: drops every stub this harness or a test installed. */
export async function endScrollTest(): Promise<void> {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
  delete (window as Partial<Window>).matchMedia;
  resetNavigation();
  await databases.dispose();
}

/** Replaces the per-test no-op `scrollIntoView` with a spy. */
export function spyOnScroll() {
  const scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();
  Element.prototype.scrollIntoView = scrollIntoView;
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  return { scrollIntoView, scrollTo };
}

/**
 * Stubs `window.matchMedia` so `(prefers-reduced-motion: reduce)` matches
 * when `reduce()` returns true; read on every call, like a live setting.
 */
export function stubReducedMotion(reduce: () => boolean): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" && reduce(),
      media: query,
    }),
  });
}

async function seed(three: boolean) {
  const db = databases.open();
  if (!three) {
    return { db, session: (await seedPushDaySession(db)).session };
  }
  const { bench, running } = await seedPushDay(db);
  const press = loadExercise("Overhead press");
  const workout = storedWorkout("Push day", [bench.id, running.id, press.id], {
    plannedSets: [3, 2, 3],
  });
  await db.exercises.add(press);
  await db.workouts.put(workout);
  const session = sessionOf(workout, [bench, running, press]);
  await db.workoutSessions.add(session);
  return { db, session };
}

/** Renders `SessionScreen` on a stored session changed by `change`. */
export async function renderScrollScreen(
  change: Change = (s) => s,
  { three = false }: { three?: boolean } = {},
) {
  const seeded = await seed(three);
  const { db } = seeded;
  const session = change(seeded.session);
  await db.workoutSessions.put(session);
  const user = userEvent.setup();
  const { container } = render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  async function stored(): Promise<InProgressSession> {
    const record = await db.workoutSessions.get(session.id);
    if (!record || record.status !== "in-progress") {
      throw new Error("The in-progress session is gone");
    }
    return record;
  }
  return { container, db, user, session, stored };
}

export function region(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

export function heading(name: string): HTMLElement {
  return within(region(name)).getByRole("heading", { level: 2 });
}

export function isCurrent(name: string): boolean {
  return region(name).getAttribute("aria-current") === "step";
}

export async function expectCurrent(name: string): Promise<void> {
  await waitFor(() => expect(isCurrent(name)).toBe(true));
}

export function control(
  role: "button" | "checkbox" | "textbox",
  name: string,
): HTMLInputElement {
  if (role === "textbox") {
    return openField(name);
  }
  return screen.getByRole<HTMLInputElement>(role, { name });
}

export function finishButton(): HTMLElement {
  return screen.getByRole("button", { name: "Finish workout" });
}

/**
 * Lets pending saves run. An effect can still be pending under load: to assert
 * that nothing scrolled, use `settleOn`.
 */
export async function settle(): Promise<void> {
  for (let round = 0; round < 5; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/**
 * For asserting that nothing scrolled: waits until `name` is current, then lets
 * the work and the effects still pending run. A scroll comes from an effect.
 */
export async function settleOn(name: string): Promise<void> {
  await expectCurrent(name);
  await settle();
  flushEffects();
}
