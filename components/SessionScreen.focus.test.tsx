import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { openField } from "@/testing/sessionFields";
import {
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  withEntry,
} from "@/testing/sessionFixtures";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-current-exercise-focus: the highlight follows the stored record
// through real saves (criteria 3, 4, 5, 9 and 13 and the Brief's edge cases).
// Push day is Bench press (3 load sets) then Running (2 duration sets).
const DATABASE_NAME = "storva-session-focus-test";
const STORE = "workout_sessions";
const SAVE_FAILED = "Couldn't save your last change. Try again.";
const databases = testDatabaseFactory(DATABASE_NAME);

beforeEach(() => {
  setDeviceClock(SAME_DAY);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // `scrollIntoView` stays: the screen is still mounted here and may scroll
  // late; `vitest.setup.ts` installs a fresh stub before every test.
  resetNavigation();
  await databases.dispose();
});

type User = ReturnType<typeof userEvent.setup>;
type Change = (session: InProgressSession) => InProgressSession;

async function renderScreen(
  change: Change = (s) => s,
  beforeRender = () => {},
) {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = change(seeded.session);
  await db.workoutSessions.put(session);
  beforeRender();
  const user = userEvent.setup();
  render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  async function stored(): Promise<InProgressSession> {
    const record = await db.workoutSessions.get(session.id);
    if (!record || record.status !== "in-progress") {
      throw new Error("The in-progress session is gone");
    }
    return record;
  }
  return { user, session, stored };
}

/** Bench press marked done with every set done; Running is current. */
const benchDone: Change = (s) =>
  withEntry(s, 0, {
    done: true,
    sets: s.exercises[0].sets.map((set) => ({ ...set, done: true })),
  });

function region(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

function isCurrent(name: string): boolean {
  return region(name).getAttribute("aria-current") === "step";
}

async function expectCurrent(name: string, other: string) {
  await waitFor(() => expect(isCurrent(name)).toBe(true));
  expect(isCurrent(other)).toBe(false);
}

function control(role: "button" | "checkbox" | "textbox", name: string) {
  if (role === "textbox") {
    return openField(name);
  }
  return screen.getByRole<HTMLInputElement>(role, { name });
}

async function replaceText(user: User, input: HTMLInputElement, text: string) {
  await user.tripleClick(input);
  await user.paste(text);
}

describe("SessionScreen current exercise (session-current-exercise-focus)", () => {
  it("makes the first exercise current when none is started", async () => {
    await renderScreen();

    await expectCurrent("Bench press", "Running");
  });

  // Changed by session-scroll-to-next-exercise, criterion 17: "its assertions
  // that `document.activeElement` is the last checkbox and that
  // `scrollIntoView` is not called are replaced by assertions that
  // `scrollIntoView` is called once on the Running region and that focus is on
  // the Running `h2`; the `window.scrollTo` not-called assertion may stay; its
  // name may change to match."
  it("criterion 3: checking every Done box of the current exercise moves the highlight, scrolls to the Running region and focuses its heading", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const { user, stored } = await renderScreen();

    for (const position of [1, 2, 3]) {
      await user.click(
        control("checkbox", `Done, set ${position} of Bench press`),
      );
    }

    await expectCurrent("Running", "Bench press");
    expect((await stored()).exercises[0].done).toBe(true);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView.mock.contexts[0]).toBe(region("Running"));
    expect(document.activeElement).toBe(
      within(region("Running")).getByRole("heading", { level: 2 }),
    );
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("criterion 4: Mark exercise done with sets still undone makes the next exercise current", async () => {
    const { user } = await renderScreen();

    await user.click(control("button", "Mark exercise done, Bench press"));

    await expectCurrent("Running", "Bench press");
  });

  it("does not move the highlight when a set of a later exercise is checked (assumption 1)", async () => {
    const { user, stored } = await renderScreen();

    await user.click(control("checkbox", "Done, set 1 of Running"));

    await waitFor(async () =>
      expect((await stored()).exercises[1].sets[0].done).toBe(true),
    );
    expect(isCurrent("Bench press")).toBe(true);
    expect(isCurrent("Running")).toBe(false);
  });

  it("criterion 5: editing a value of a past exercise stores it and keeps the highlight", async () => {
    const { user, stored } = await renderScreen(benchDone);
    await expectCurrent("Running", "Bench press");

    await replaceText(
      user,
      control("textbox", "Load (kg) for set 1 of Bench press"),
      "42.5",
    );
    await user.click(document.body);

    await waitFor(async () =>
      expect((await stored()).exercises[0].sets[0]).toMatchObject({
        loadKg: 42.5,
      }),
    );
    expect(isCurrent("Running")).toBe(true);
    expect(isCurrent("Bench press")).toBe(false);
  });

  it("criterion 5: unchecking a set of a past exercise makes it current again", async () => {
    const { user } = await renderScreen(benchDone);
    await expectCurrent("Running", "Bench press");

    await user.click(control("checkbox", "Done, set 2 of Bench press"));

    await expectCurrent("Bench press", "Running");
  });

  it.each(["Mark exercise not done, Bench press", "Add set, Bench press"])(
    "criterion 5: %s on a past exercise makes it current again",
    async (name) => {
      const { user } = await renderScreen(benchDone);
      await expectCurrent("Running", "Bench press");

      await user.click(control("button", name));

      await expectCurrent("Bench press", "Running");
    },
  );

  it("Remove last set that removes the only undone set moves the highlight on (edge case)", async () => {
    const { user } = await renderScreen((s) =>
      withEntry(s, 0, {
        sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i < 2 })),
      }),
    );
    await expectCurrent("Bench press", "Running");

    await user.click(control("button", "Remove last set, Bench press"));

    await expectCurrent("Running", "Bench press");
  });

  it("keeps the highlight when the action's save fails (edge case)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { user, stored } = await renderScreen();
    spyOnStore(STORE, "put", () => true);

    await user.click(control("button", "Mark exercise done, Bench press"));

    await screen.findByText(SAVE_FAILED);
    expect(isCurrent("Bench press")).toBe(true);
    expect(isCurrent("Running")).toBe(false);
    vi.restoreAllMocks();
    expect((await stored()).exercises[0].done).toBe(false);
  });

  it("criterion 9: a dimmed section still stores typed values, Done boxes and Add set", async () => {
    const { user, stored } = await renderScreen();
    expect(isCurrent("Running")).toBe(false);
    const running = within(region("Running"));

    await replaceText(
      user,
      openField("Minutes for set 1 of Running", region("Running")),
      "20",
    );
    await user.click(document.body);
    await user.click(
      running.getByRole("checkbox", { name: "Done, set 2 of Running" }),
    );
    await user.click(running.getByRole("button", { name: "Add set, Running" }));

    await waitFor(async () =>
      expect((await stored()).exercises[1].sets).toHaveLength(3),
    );
    const [first, second] = (await stored()).exercises[1].sets;
    expect(first).toMatchObject({ durationSec: 1200 });
    expect(second.done).toBe(true);
    expect(isCurrent("Bench press")).toBe(true);
  });

  it("criterion 13: rendering writes nothing to the database", async () => {
    let puts = { calls: 0, failures: 0 };
    await renderScreen(undefined, () => {
      puts = spyOnStore(STORE, "put");
    });

    await expectCurrent("Bench press", "Running");
    expect(puts.calls).toBe(0);
  });

  it("criterion 13: a change of current exercise stores only the action, with no new field", async () => {
    const { user, session, stored } = await renderScreen();
    const puts = spyOnStore(STORE, "put");

    await user.click(control("button", "Mark exercise done, Bench press"));

    await expectCurrent("Running", "Bench press");
    await waitFor(async () =>
      expect((await stored()).exercises[0].done).toBe(true),
    );
    expect(puts.calls).toBe(1);
    const record = await stored();
    expect(Object.keys(record).sort()).toEqual(Object.keys(session).sort());
    expect(Object.keys(record.exercises[0]).sort()).toEqual(
      Object.keys(session.exercises[0]).sort(),
    );
    expect(record.exercises[1]).toEqual(session.exercises[1]);
  });
});
