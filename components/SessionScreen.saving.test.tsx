import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { dismissSessionExpiryNotice } from "@/lib/db/dismissSessionExpiryNotice";
import { expireWorkoutSession } from "@/lib/db/expireWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type {
  InProgressSession,
  WorkoutSession,
} from "@/lib/domain/workoutSession";
import { withAppShell } from "@/testing/appShellContext";
import { fixtureId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  deleteRawRecord,
  holdStore,
  putRawRecord,
  readRawDatabase,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  secondLoad,
  seedPushDaySession,
  setDeviceClock,
  withEntry,
  withRunningMinutes,
  withSecondLoad,
} from "@/testing/sessionFixtures";
// `textbox` presses the row's pencil when the field is hidden (criterion 6).
import { openField as textbox, shownField } from "@/testing/sessionFields";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// When typed values are saved and what is shown when that fails (Feature
// Brief scope items 4, 7 and 8). SessionScreen.test.tsx covers the rest.
const DATABASE_NAME = "storva-session-saving-test";
const STORE = "workout_sessions";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

const SAVE_FAILED = "Couldn't save your last change. Try again.";
const DISCARD_FAILED = "Couldn't discard the workout. Try again.";
const NOT_SAVED = "Your last change wasn't saved.";
const ENDED =
  "This workout was already finished or discarded in another window.";
const LOAD = "Load (kg) for set 1 of Bench press";
const LAST_LOAD = "Load (kg) for set 3 of Bench press";
const REPS = "Reps for set 1 of Bench press";
// Another Bench press field, one the tests type into besides the first load.
const SECOND_LOAD = "Load (kg) for set 2 of Bench press";
const MINUTES = "Minutes for set 1 of Running";
const SECONDS = "Seconds for set 1 of Running";

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  await releaseHeldStores();
  // Back to jsdom's own value.
  delete (document as { visibilityState?: unknown }).visibilityState;
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

type User = ReturnType<typeof userEvent.setup>;

async function renderScreen(
  change: (session: InProgressSession) => InProgressSession = (s) => s,
) {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const session = change(seeded.session);
  await db.workoutSessions.put(session);
  const user = userEvent.setup();
  const view = render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  return { db, user, ...seeded, ...view, session };
}

const doneSet = (s: InProgressSession) =>
  withEntry(s, 0, {
    sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i === 0 })),
  });

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

/** Replaces the text, leaving the field focused. */
async function type(user: User, name: string, text: string) {
  await user.tripleClick(textbox(name));
  await user.keyboard(text);
}

async function leaveField(user: User) {
  await user.click(document.body);
}

async function storedSession(id: string): Promise<InProgressSession> {
  const { stores } = await readRawDatabase(DATABASE_NAME);
  return (stores[STORE] as InProgressSession[]).find((s) => s.id === id)!;
}

async function firstEntry(id: string) {
  return (await storedSession(id)).exercises[0];
}

function inOtherWindow(): StorvaDatabase {
  otherWindow ??= new StorvaDatabase({ name: DATABASE_NAME });
  return otherWindow;
}

function goToBackground() {
  Object.defineProperty(document, "visibilityState", {
    value: "hidden",
    configurable: true,
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function finishedCopy(session: InProgressSession): WorkoutSession {
  return {
    ...session,
    status: "finished",
    finishedAt: SAME_DAY.toISOString(),
  };
}

function secondLoadIs(loadKg: number) {
  return (record: InProgressSession) => secondLoad(record) === loadKg;
}

function errorMessages(): string[] {
  return (
    vi
      .mocked(console.error)
      .mock.calls.map(([line]) => String(line))
      // Only storva's own lines: React also warns through console.error.
      .filter((line) => line.startsWith("{"))
      .map((line) => JSON.parse(line).message)
  );
}

describe("saving on leaving a field (criterion 5a)", () => {
  it.each<[string, string, (s: InProgressSession) => unknown, number]>([
    [LOAD, "12", (s) => s.exercises[0].sets[0], 12],
    [REPS, "12", (s) => s.exercises[0].sets[0], 12],
    [SECOND_LOAD, "12", (s) => s.exercises[0].sets[1], 12],
    [MINUTES, "12", (s) => s.exercises[1].sets[0], 720],
  ])(
    "%s: no write per keystroke, one on leaving",
    async (name, text, pick, value) => {
      const { user, session } = await renderScreen();
      const puts = spyOnStore(STORE, "put");

      await user.tripleClick(textbox(name));
      for (const key of text) {
        await user.keyboard(key);
        expect(await storedSession(session.id)).toEqual(session);
      }
      expect(puts.calls).toBe(0);
      await leaveField(user);

      await waitFor(async () =>
        expect(JSON.stringify(pick(await storedSession(session.id)))).toContain(
          String(value),
        ),
      );
      expect(puts.calls).toBe(1);
      expect(textbox(name).value).toBe(text);
    },
  );

  it("writes nothing from Minutes to Seconds, then one duration", async () => {
    const { user, session } = await renderScreen();
    const puts = spyOnStore(STORE, "put");

    await type(user, MINUTES, "12");
    await type(user, SECONDS, "34");
    expect(puts.calls).toBe(0);
    expect(await storedSession(session.id)).toEqual(session);
    await leaveField(user);

    await waitFor(async () =>
      expect((await storedSession(session.id)).exercises[1].sets[0]).toEqual({
        ...session.exercises[1].sets[0],
        durationSec: 754,
      }),
    );
    expect(puts.calls).toBe(1);
  });

  it.each([LOAD, REPS, SECOND_LOAD, MINUTES])(
    "writes nothing on entering and leaving %s",
    async (name) => {
      const { user, session } = await renderScreen();
      const puts = spyOnStore(STORE, "put");

      await user.click(textbox(name));
      await leaveField(user);
      // The next write: an action, queued behind anything the blur started.
      await user.click(button("Mark exercise done, Running"));

      await waitFor(async () =>
        expect((await storedSession(session.id)).exercises[1].done).toBe(true),
      );
      expect(puts.calls).toBe(1);
    },
  );
});

describe("going to the background (criterion 5b)", () => {
  it.each([
    ["12", 12],
    ["1", 1],
  ])("stores %s and keeps the text and focus", async (text, value) => {
    const { user, session } = await renderScreen();
    await type(user, SECOND_LOAD, text);

    goToBackground();

    await waitFor(async () =>
      expect(secondLoad(await storedSession(session.id))).toBe(value),
    );
    expect(textbox(SECOND_LOAD).value).toBe(text);
    expect(document.activeElement).toBe(shownField(SECOND_LOAD));
  });

  it("keeps the stored text on screen until the field is left (point 5)", async () => {
    const { user, session } = await renderScreen();
    const running = textbox("Minutes for set 1 of Running");
    await type(user, SECOND_LOAD, "120");
    goToBackground();
    await waitFor(async () =>
      expect(secondLoad(await storedSession(session.id))).toBe(120),
    );

    await inOtherWindow().workoutSessions.put(
      withRunningMinutes(withSecondLoad(session, 45), 33),
    );
    await waitFor(() => expect(running.value).toBe("33"));
    expect(textbox(SECOND_LOAD).value).toBe("120");
    await leaveField(user);

    await waitFor(() => expect(textbox(SECOND_LOAD).value).toBe("45"));
  });

  it("stores nothing for invalid text and keeps it with its message", async () => {
    const { user, session } = await renderScreen();
    await type(user, SECOND_LOAD, "1:30");

    goToBackground();
    await user.click(button("Mark exercise done, Running"));
    await waitFor(async () =>
      expect((await storedSession(session.id)).exercises[1].done).toBe(true),
    );

    expect(secondLoad(await storedSession(session.id))).toBe(10);
    expect(textbox(SECOND_LOAD).value).toBe("1:30");
    expect(textbox(SECOND_LOAD).getAttribute("aria-invalid")).toBe("true");
  });

  it("does nothing on coming back to the foreground", async () => {
    const { user } = await renderScreen();
    await type(user, SECOND_LOAD, "120");
    const puts = spyOnStore(STORE, "put");

    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const pending = textbox(SECOND_LOAD).value;
    await user.click(button("Mark exercise done, Running"));
    await screen.findByRole("button", {
      name: "Mark exercise not done, Running",
    });

    expect(pending).toBe("120");
    // The blur caused by the tap, and the tap.
    expect(puts.calls).toBe(2);
  });
});

interface ActionCase {
  control: string;
  change?: (session: InProgressSession) => InProgressSession;
  applied: (session: InProgressSession) => unknown;
  expected: unknown;
}

const ACTIONS: ActionCase[] = [
  {
    control: "Done, set 2 of Bench press",
    applied: (s) => s.exercises[0].sets[1].done,
    expected: true,
  },
  {
    control: "Done, set 1 of Bench press",
    change: doneSet,
    applied: (s) => s.exercises[0].sets[0].done,
    expected: false,
  },
  {
    control: "Mark exercise done, Bench press",
    applied: (s) => s.exercises[0].done,
    expected: true,
  },
  {
    control: "Mark exercise not done, Bench press",
    change: (s) => withEntry(s, 0, { done: true }),
    applied: (s) => s.exercises[0].done,
    expected: false,
  },
  {
    control: "Add set, Bench press",
    applied: (s) => s.exercises[0].sets.length,
    expected: 4,
  },
  {
    control: "Remove last set, Bench press",
    applied: (s) => s.exercises[0].sets.length,
    expected: 2,
  },
];

describe.each(ACTIONS)(
  "$control with a draft pending (criterion 5c)",
  ({ control, change, applied, expected }) => {
    function controlElement() {
      return screen.getByRole(
        control.startsWith("Done,") ? "checkbox" : "button",
        { name: control },
      );
    }

    /** Without the blur a real tap causes, so only the action can save. */
    function tapWithoutBlur() {
      fireEvent.click(controlElement());
    }

    it.each(["with a blur", "without a blur"])(
      "saves every valid draft first, then applies (%s)",
      async (how) => {
        const { user, session } = await renderScreen(change);
        await type(user, LOAD, "12");
        await type(user, SECOND_LOAD, "75");
        await type(user, MINUTES, "20");
        const puts: InProgressSession[] = [];
        spyOnStore(STORE, "put", (record: InProgressSession) => {
          puts.push(structuredClone(record));
          return false;
        });

        if (how === "with a blur") {
          await user.click(controlElement());
        } else {
          tapWithoutBlur();
        }

        await waitFor(async () =>
          expect(applied(await storedSession(session.id))).toBe(expected),
        );
        const stored = await storedSession(session.id);
        expect(stored.exercises[0].sets[0]).toMatchObject({ loadKg: 12 });
        expect(secondLoad(stored)).toBe(75);
        expect(stored.exercises[1].sets[0]).toMatchObject({
          durationSec: 1200,
        });
        const last = puts[puts.length - 1];
        expect(applied(last)).toBe(expected);
        for (const earlier of puts.slice(0, -1)) {
          expect(applied(earlier)).not.toBe(expected);
        }
      },
    );

    it("does not happen when the draft's save fails", async () => {
      const { user, session } = await renderScreen(change);
      const puts = spyOnStore(STORE, "put", secondLoadIs(75));
      await type(user, SECOND_LOAD, "75");

      await user.click(controlElement());

      await screen.findByText(SAVE_FAILED);
      // The blur's save and the action's own.
      await waitFor(() => expect(puts.failures).toBe(2));
      vi.restoreAllMocks();
      // Anything the tap queued has run once this write is in.
      await type(user, SECOND_LOAD, "80");
      await user.click(button("Mark exercise done, Running"));
      await waitFor(async () =>
        expect((await storedSession(session.id)).exercises[1].done).toBe(true),
      );
      expect(applied(await storedSession(session.id))).toBe(applied(session));
      expect(controlElement()).toBeTruthy();
    });

    it("is not blocked by an invalid draft, which keeps its text", async () => {
      const { user, session } = await renderScreen(change);
      await type(user, SECOND_LOAD, "abc");

      await user.click(controlElement());

      await waitFor(async () =>
        expect(applied(await storedSession(session.id))).toBe(expected),
      );
      expect(secondLoad(await storedSession(session.id))).toBe(10);
      expect(textbox(SECOND_LOAD).value).toBe("abc");
    });
  },
);

describe("Add set after typing (criterion 5c)", () => {
  it("copies the value just typed in the last set", async () => {
    const { user, session } = await renderScreen();
    await type(user, LAST_LOAD, "12");

    await user.click(button("Add set, Bench press"));

    await waitFor(async () =>
      expect((await firstEntry(session.id)).sets[3]).toMatchObject({
        loadKg: 12,
        done: false,
      }),
    );
  });
});

describe("failed saves (criterion 5d)", () => {
  it("keeps the text after leaving the field, with one alert and one log line", async () => {
    const { user, session } = await renderScreen();
    const puts = spyOnStore(STORE, "put", () => true);
    await type(user, SECOND_LOAD, "120");

    await leaveField(user);

    expect((await screen.findByText(SAVE_FAILED)).getAttribute("role")).toBe(
      "alert",
    );
    expect(screen.getAllByText(SAVE_FAILED)).toHaveLength(1);
    expect(puts.failures).toBe(1);
    expect(errorMessages()).toEqual(["Saving a workout session change failed"]);
    expect(textbox(SECOND_LOAD).value).toBe("120");
    expect(secondLoad(await storedSession(session.id))).toBe(10);
  });

  it("keeps the message while one of two unsaved fields is saved, and drops it after both", async () => {
    const { user, session } = await renderScreen();
    let failing = (record: InProgressSession) => record !== undefined;
    spyOnStore(STORE, "put", (record: InProgressSession) => failing(record));
    await type(user, SECOND_LOAD, "120");
    await type(user, LOAD, "12");
    await leaveField(user);
    await screen.findByText(SAVE_FAILED);

    failing = secondLoadIs(120);
    await user.click(textbox(LOAD));
    await leaveField(user);
    await waitFor(async () =>
      expect((await firstEntry(session.id)).sets[0]).toMatchObject({
        loadKg: 12,
      }),
    );
    expect(screen.getByText(SAVE_FAILED)).toBeTruthy();

    failing = () => false;
    await user.click(textbox(SECOND_LOAD));
    await leaveField(user);
    await waitFor(() => expect(screen.queryByText(SAVE_FAILED)).toBeNull());
    expect(secondLoad(await storedSession(session.id))).toBe(120);
  });
});

describe("leaving the screen (criterion 5e)", () => {
  function App({ db }: { db: StorvaDatabase }) {
    const [screenName, setScreenName] = useState("session");
    return withAppShell(
      <>
        <button type="button" onClick={() => setScreenName("home")}>
          Leave
        </button>
        <button type="button" onClick={() => setScreenName("session")}>
          Come back
        </button>
        {screenName === "session" ? <SessionScreen /> : <HomePage />}
      </>,
      { db },
    );
  }

  async function renderApp(
    change: (session: InProgressSession) => InProgressSession = (s) => s,
  ) {
    const db = databases.open();
    const seeded = await seedPushDaySession(db);
    const session = change(seeded.session);
    await db.workoutSessions.put(session);
    render(<App db={db} />);
    await screen.findByRole("button", { name: "Finish workout" });
    return { db, ...seeded, session, user: userEvent.setup() };
  }

  /** A client-side unmount: no blur comes first. */
  function leave() {
    fireEvent.click(button("Leave"));
  }

  it("stores a valid draft, and coming back shows it", async () => {
    const { user, session } = await renderApp();
    await type(user, SECOND_LOAD, "120");

    leave();
    await screen.findByRole("link", { name: "Resume" });
    fireEvent.click(button("Come back"));

    await screen.findByRole("button", { name: "Finish workout" });
    await waitFor(() => expect(textbox(SECOND_LOAD).value).toBe("120"));
    expect(secondLoad(await storedSession(session.id))).toBe(120);
  });

  it("does not store an invalid draft", async () => {
    const { user, session } = await renderApp();
    const puts = spyOnStore(STORE, "put");
    await type(user, SECOND_LOAD, "abc");

    leave();
    await screen.findByRole("link", { name: "Resume" });

    expect(puts.calls).toBe(0);
    expect(await storedSession(session.id)).toEqual(session);
  });

  it("is not blocked by a failed save, which logs one line", async () => {
    const { user, session } = await renderApp();
    const puts = spyOnStore(STORE, "put", () => true);
    await type(user, SECOND_LOAD, "120");

    leave();

    expect(await screen.findByRole("link", { name: "Resume" })).toBeTruthy();
    await waitFor(() =>
      expect(errorMessages()).toEqual([
        "Saving a workout session change failed",
      ]),
    );
    expect(puts.failures).toBe(1);
    expect(secondLoad(await storedSession(session.id))).toBe(10);
  });

  it("saves on a later date before Home's check ends the session (criterion 19h)", async () => {
    const { db, user, session, bench } = await renderApp(doneSet);
    await type(user, LOAD, "20");
    vi.setSystemTime(NEXT_DAY);

    leave();

    await screen.findByText(/was finished automatically/);
    expect(await storedSession(session.id)).toMatchObject({
      status: "finished",
      exercises: [{ sets: [{ loadKg: 20 }, {}, {}] }, {}],
    });
    expect((await db.exercises.get(bench.id))?.measurement).toMatchObject({
      defaultLoadKg: 20,
    });
  });
});

describe("another session replaces the one shown (criterion 5f)", () => {
  function successorOf(session: InProgressSession): InProgressSession {
    return {
      ...session,
      id: fixtureId(),
      startedAt: SAME_DAY.toISOString(),
      workoutName: "Second",
    };
  }

  async function replaceBy(
    session: InProgressSession,
    end: "finished" | "discarded",
  ) {
    const next = successorOf(session);
    const db = inOtherWindow();
    await act(() =>
      db.transaction("rw", db.workoutSessions, async () => {
        if (end === "finished") {
          await db.workoutSessions.put(finishedCopy(session));
        } else {
          await db.workoutSessions.delete(session.id);
        }
        await db.workoutSessions.add(next);
      }),
    );
    await screen.findByRole("heading", { level: 1, name: "Second" });
    return next;
  }

  it.each(["finished", "discarded"] as const)(
    "carries no draft, error or save message over (%s)",
    async (end) => {
      const { user, session } = await renderScreen(doneSet);
      spyOnStore(STORE, "put", secondLoadIs(120));
      await type(user, LOAD, "abc");
      await type(user, REPS, "7");
      await type(user, SECOND_LOAD, "120");
      await leaveField(user);
      await screen.findByText(SAVE_FAILED);
      await waitFor(async () =>
        expect((await firstEntry(session.id)).sets[0]).toMatchObject({
          reps: 7,
        }),
      );
      const before = await storedSession(session.id);

      const next = await replaceBy(before, end);

      expect(textbox(LOAD).value).toBe("10");
      expect(textbox(SECOND_LOAD).value).toBe("10");
      expect(screen.queryAllByRole("alert")).toEqual([]);
      expect(screen.queryByText(ENDED)).toBeNull();
      // A write made now touches only the new session.
      await user.click(button("Mark exercise done, Running"));
      await waitFor(async () =>
        expect((await storedSession(next.id)).exercises[1].done).toBe(true),
      );
      expect((await storedSession(next.id)).exercises[0]).toEqual(
        next.exercises[0],
      );
      expect(await storedSession(session.id)).toEqual(
        end === "finished"
          ? { ...finishedCopy(before), updatedAt: before.updatedAt }
          : undefined,
      );
    },
  );

  it("carries no finish message over", async () => {
    const { user, session } = await renderScreen();
    await user.click(button("Finish workout"));
    await screen.findByText(
      "Mark at least one set done, or discard the workout.",
    );

    await replaceBy(session, "discarded");

    expect(screen.queryAllByRole("alert")).toEqual([]);
  });

  it("closes the finish dialog, and finishes nothing", async () => {
    const { user, session } = await renderScreen(doneSet);
    await user.click(button("Finish workout"));
    await screen.findByRole("dialog");

    const next = await replaceBy(session, "discarded");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await storedSession(next.id)).toEqual(next);
  });

  it("does not open the dialog of a Finish begun on the first", async () => {
    const { user, session } = await renderScreen(doneSet);
    const hold = await holdStore(DATABASE_NAME, STORE);
    await user.click(button("Finish workout"));
    await hold.release();

    await replaceBy(session, "discarded");
    await user.click(button("Mark exercise done, Running"));
    await screen.findByRole("button", {
      name: "Mark exercise not done, Running",
    });

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("a session that ended elsewhere, live update held back (criterion 5g)", () => {
  // Raw writes: this window's live query does not see them.
  const ENDS: [string, (session: InProgressSession) => Promise<void>][] = [
    [
      "finished",
      (session) =>
        putRawRecord(DATABASE_NAME, STORE, { ...finishedCopy(session) }),
    ],
    [
      "discarded",
      (session) => deleteRawRecord(DATABASE_NAME, STORE, session.id),
    ],
  ];

  async function expectEnded(changeLost: boolean) {
    expect((await screen.findByText(ENDED)).getAttribute("role")).toBe(
      "status",
    );
    const alerts = screen.queryAllByRole("alert").map((a) => a.textContent);
    expect(alerts).toEqual(changeLost ? [NOT_SAVED] : []);
    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
    expect(screen.queryByRole("button", { name: "Finish workout" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  }

  it.each(ENDS)("%s: a save is refused at once", async (_label, end) => {
    const { user, session } = await renderScreen();
    await type(user, SECOND_LOAD, "120");
    await end(session);
    const before = await readRawDatabase(DATABASE_NAME);

    await leaveField(user);

    await expectEnded(true);
    expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
  });

  it.each(ENDS)("%s: an action is refused at once", async (_label, end) => {
    const { user, session } = await renderScreen();
    await end(session);
    const before = await readRawDatabase(DATABASE_NAME);

    await user.click(button("Add set, Bench press"));

    await expectEnded(true);
    expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
  });

  it.each(ENDS)(
    "%s: Finish workout says so at once, with no dialog (point 2)",
    async (_label, end) => {
      const { user, session } = await renderScreen(doneSet);
      await end(session);
      const before = await readRawDatabase(DATABASE_NAME);

      await user.click(button("Finish workout"));

      await expectEnded(false);
      expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
    },
  );

  it.each(ENDS)(
    "%s: confirming Finish replaces the dialog at once (criterion 16)",
    async (_label, end) => {
      const { user, session } = await renderScreen(doneSet);
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      await end(session);
      const before = await readRawDatabase(DATABASE_NAME);

      await user.click(button("Finish"));

      await expectEnded(false);
      expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
    },
  );
});

describe("a set that disappears (criterion 5h)", () => {
  it.each(["here", "in another window"])(
    "takes its draft and error with it when removed %s, and Finish works",
    async (where) => {
      const { db, user, session } = await renderScreen(doneSet);
      await type(user, LAST_LOAD, "abc");
      await leaveField(user);
      expect(screen.getByRole("alert")).toBeTruthy();

      if (where === "here") {
        await user.click(button("Remove last set, Bench press"));
      } else {
        await inOtherWindow().workoutSessions.put(
          withEntry(session, 0, {
            sets: session.exercises[0].sets.slice(0, 2),
          }),
        );
      }
      await waitFor(() =>
        expect(screen.queryByRole("textbox", { name: LAST_LOAD })).toBeNull(),
      );

      await user.click(button("Finish workout"));
      expect(await screen.findByRole("dialog")).toBeTruthy();
      await user.click(button("Finish"));
      await screen.findByText("Workout saved.");
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      );
    },
  );

  it("takes a failed draft and the message with it", async () => {
    const { user, session } = await renderScreen(doneSet);
    const puts = spyOnStore(STORE, "put", () => true);
    await type(user, LAST_LOAD, "12");
    await leaveField(user);
    await screen.findByText(SAVE_FAILED);
    expect(puts.failures).toBe(1);
    vi.restoreAllMocks();

    await inOtherWindow().workoutSessions.put(
      withEntry(session, 0, { sets: session.exercises[0].sets.slice(0, 2) }),
    );

    await waitFor(() => expect(screen.queryByText(SAVE_FAILED)).toBeNull());
  });
});

describe("discarding with drafts (criterion 10a)", () => {
  async function openDiscard(user: User) {
    await user.click(button("Discard workout"));
    return screen.findByRole("dialog");
  }

  it.each([
    ["valid", "120"],
    ["invalid", "abc"],
    ["failed", "120"],
  ])("deletes and stores nothing with a %s draft", async (kind, text) => {
    const { user, session, unmount } = await renderScreen();
    spyOnStore(STORE, "put", () => kind === "failed");
    await type(user, SECOND_LOAD, text);
    await openDiscard(user);
    if (kind === "failed") {
      await screen.findByText(SAVE_FAILED);
    }

    await user.click(button("Discard"));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/"));
    expect(await storedSession(session.id)).toBeUndefined();
    for (const message of [SAVE_FAILED, ENDED, NOT_SAVED]) {
      expect(screen.queryByText(message)).toBeNull();
    }
    const puts = spyOnStore(STORE, "put");
    unmount();
    expect(await storedSession(session.id)).toBeUndefined();
    expect(puts.calls).toBe(0);
  });

  it.each(["succeeds", "fails"])(
    "is not undone, or followed by a message, when a save under way %s",
    async (how) => {
      const { user, session } = await renderScreen();
      const puts = spyOnStore(STORE, "put", () => how === "fails");
      const hold = await holdStore(DATABASE_NAME, STORE);
      await type(user, SECOND_LOAD, "120");
      await openDiscard(user);
      await user.click(button("Discard"));
      // Point 9: nothing has been deleted yet, so the fields are still there.
      expect(textbox(SECOND_LOAD).value).toBe("120");

      await hold.release();

      await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(1));
      expect(puts.calls).toBe(1);
      expect(await storedSession(session.id)).toBeUndefined();
      for (const text of [SAVE_FAILED, ENDED, NOT_SAVED]) {
        expect(screen.queryByText(text)).toBeNull();
      }
      expect(errorMessages()).toEqual([]);
    },
  );

  it("keeps drafts, errors and messages on Cancel", async () => {
    const { user } = await renderScreen();
    const puts = spyOnStore(STORE, "put", () => true);
    await type(user, LOAD, "abc");
    await type(user, SECOND_LOAD, "120");
    await openDiscard(user);
    await screen.findByText(SAVE_FAILED);

    await user.click(button("Cancel"));

    expect(puts.failures).toBeGreaterThan(0);
    expect(textbox(LOAD).value).toBe("abc");
    expect(textbox(LOAD).getAttribute("aria-invalid")).toBe("true");
    expect(textbox(SECOND_LOAD).value).toBe("120");
    expect(screen.getByText(SAVE_FAILED)).toBeTruthy();
  });

  it("keeps drafts when the discard fails, and the next save point stores them (point 1)", async () => {
    const { user, session } = await renderScreen();
    const deletes = spyOnStore(STORE, "delete", () => true);
    await type(user, LOAD, "abc");
    await openDiscard(user);

    await user.click(button("Discard"));

    expect(await screen.findByText(DISCARD_FAILED)).toBeTruthy();
    expect(deletes.failures).toBe(1);
    expect(textbox(LOAD).value).toBe("abc");
    expect(routerPush).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await type(user, LOAD, "12");
    await leaveField(user);
    await waitFor(async () =>
      expect((await firstEntry(session.id)).sets[0]).toMatchObject({
        loadKg: 12,
      }),
    );
  });
});

describe("Finish with drafts (criteria 11, 11a and 11b)", () => {
  it("saves a valid draft before the preconditions, and the finish uses it", async () => {
    const { db, user, session, bench } = await renderScreen(doneSet);
    await type(user, LOAD, "20");

    // No blur: only Finish can save it.
    fireEvent.click(button("Finish workout"));
    await screen.findByRole("dialog");
    expect((await firstEntry(session.id)).sets[0]).toMatchObject({
      loadKg: 20,
    });
    await user.click(button("Finish"));
    await screen.findByText("Workout saved.");

    expect((await db.exercises.get(bench.id))?.measurement).toEqual({
      kind: "load",
      defaultLoadKg: 20,
      defaultReps: 10,
    });
  });

  it.each([
    ["an invalid field", doneSet, "abc"],
    ["no set done", (s: InProgressSession) => s, "10"],
  ])(
    "saves valid drafts first even when refused for %s",
    async (_label, change, loadText) => {
      const { db, user, session, bench, running } = await renderScreen(change);
      await type(user, LOAD, loadText);
      await type(user, SECOND_LOAD, "120");

      fireEvent.click(button("Finish workout"));

      await screen.findByText(
        loadText === "abc"
          ? "Fix the highlighted fields before finishing."
          : "Mark at least one set done, or discard the workout.",
      );
      expect(secondLoad(await storedSession(session.id))).toBe(120);
      expect((await firstEntry(session.id)).sets[0]).toMatchObject({
        loadKg: 10,
      });
      if (loadText === "abc") {
        await waitFor(() =>
          expect(document.activeElement).toBe(shownField(LOAD)),
        );
      }
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await db.exercises.toArray()).toEqual([bench, running]);
    },
  );

  it("retries a failed draft: the dialog opens and the new value is used", async () => {
    const { db, user, bench } = await renderScreen(doneSet);
    let failing = true;
    const puts = spyOnStore(STORE, "put", () => failing);
    await type(user, LOAD, "20");
    await leaveField(user);
    await screen.findByText(SAVE_FAILED);
    expect(puts.failures).toBe(1);
    failing = false;

    await user.click(button("Finish workout"));
    await screen.findByRole("dialog");
    expect(screen.queryByText(SAVE_FAILED)).toBeNull();
    await user.click(button("Finish"));

    await screen.findByText("Workout saved.");
    expect((await db.exercises.get(bench.id))?.measurement).toMatchObject({
      defaultLoadKg: 20,
    });
  });

  it("opens no dialog while the retry fails, and shows the message by the button", async () => {
    const { db, user, session, bench } = await renderScreen(doneSet);
    const puts = spyOnStore(STORE, "put", () => true);
    await type(user, LOAD, "20");
    await leaveField(user);
    await screen.findByText(SAVE_FAILED);

    await user.click(button("Finish workout"));

    await waitFor(() =>
      expect(button("Finish workout").nextElementSibling?.textContent).toBe(
        SAVE_FAILED,
      ),
    );
    expect(puts.failures).toBe(2);
    expect(screen.getAllByText(SAVE_FAILED)).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(textbox(LOAD).value).toBe("20");
    expect(await storedSession(session.id)).toEqual(session);
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it.each(["succeeds", "fails"])(
    "treats a draft that became pending with the dialog open the same way when its save %s",
    async (how) => {
      const { db, user, session, bench } = await renderScreen(doneSet);
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      fireEvent.change(textbox(LOAD), { target: { value: "20" } });
      let failing = true;
      const puts = spyOnStore(STORE, "put", () => failing);
      goToBackground();
      await screen.findByText(SAVE_FAILED);
      expect(puts.failures).toBe(1);
      failing = how === "fails";

      await user.click(button("Finish"));

      if (how === "succeeds") {
        await screen.findByText("Workout saved.");
        expect((await db.exercises.get(bench.id))?.measurement).toMatchObject({
          defaultLoadKg: 20,
        });
        return;
      }
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(button("Finish workout").nextElementSibling?.textContent).toBe(
        SAVE_FAILED,
      );
      expect(textbox(LOAD).value).toBe("20");
      expect(await storedSession(session.id)).toEqual(session);
      expect(await db.exercises.get(bench.id)).toEqual(bench);
    },
  );

  it.each(["Finish", "Discard"])(
    "shows nothing about the end while this window's %s completes after the live update (point 9)",
    async (how) => {
      const { db, user, session } = await renderScreen(doneSet);
      const secondLoadField = textbox(SECOND_LOAD);
      await user.click(
        button(how === "Finish" ? "Finish workout" : "Discard workout"),
      );
      await screen.findByRole("dialog");
      if (how === "Discard")
        fireEvent.change(secondLoadField, { target: { value: "120" } });
      // The transaction commits, but its result reaches the screen late.
      let letThrough = () => {};
      const gate = new Promise<void>((resolve) => {
        letThrough = resolve;
      });
      const transaction = db.transaction.bind(db) as (
        ...args: unknown[]
      ) => Promise<unknown>;
      vi.spyOn(db, "transaction").mockImplementationOnce(((
        ...args: unknown[]
      ) =>
        transaction(...args).then((result) =>
          gate.then(() => result),
        )) as never);

      await user.click(button(how));
      await waitFor(async () => {
        const stored = await storedSession(session.id);
        expect(stored?.status ?? "deleted").not.toBe("in-progress");
      });
      // Another live query has seen a change made after it.
      await act(() =>
        db.meta.put({
          key: "sessionExpiryNotice",
          value: {
            outcome: "finished",
            workoutName: "Legs",
            startedAt: "2026-11-01T12:00:00.000Z",
          },
        }),
      );
      await act(() => db.workoutSessions.toArray());

      expect(textbox(LOAD)).toBeTruthy();
      for (const message of [ENDED, NOT_SAVED, "No workout in progress."]) {
        expect(screen.queryByText(message)).toBeNull();
      }
      expect(screen.queryByText(/automatically/)).toBeNull();
      await act(async () => letThrough());
      if (how === "Finish") {
        await screen.findByText("Workout saved.");
      } else {
        await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/"));
      }
    },
  );

  it("keeps the fields until a finish under way completes (point 9)", async () => {
    const { user } = await renderScreen(doneSet);
    await user.click(button("Finish workout"));
    await screen.findByRole("dialog");
    const hold = await holdStore(DATABASE_NAME, STORE);

    await user.click(button("Finish"));
    expect(textbox(LOAD)).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    await hold.release();

    await screen.findByText("Workout saved.");
  });

  it("finishes with a missing exercise and no done set as no longer existing (criterion 17a)", async () => {
    const { db, user, running } = await renderScreen(doneSet);
    await db.exercises.delete(running.id);

    await user.click(button("Finish workout"));
    await screen.findByRole("dialog");
    await user.click(button("Finish"));

    expect(
      await screen.findByText(
        "Running: exercise no longer exists, defaults unchanged",
      ),
    ).toBeTruthy();
  });

  // KNOWN DEFECT, reported: remove `.fails` when it is fixed.
  it.fails(
    "does not open its dialog over the discard dialog opened meanwhile",
    async () => {
      const { user } = await renderScreen(doneSet);
      const hold = await holdStore(DATABASE_NAME, STORE);
      await user.click(button("Finish workout"));
      await user.click(button("Discard workout"));
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      await hold.release();

      // The finish dialog opens as soon as the held read is answered.
      await expect(
        waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(2), {
          timeout: 300,
        }),
      ).rejects.toThrow();
    },
  );
});

describe("messages with no session in progress (criteria 19h, 24, 24m and 24n)", () => {
  const NOTICE_TEXT = /^Your "Push day" workout from 30 Nov 2026 was/;
  const LEGS_TEXT = /^Your "Legs" workout from 1 Nov 2026 was/;
  const LEGS_NOTICE = {
    key: "sessionExpiryNotice",
    value: {
      outcome: "finished",
      workoutName: "Legs",
      startedAt: "2026-11-01T12:00:00.000Z",
    },
  };

  it("shows an undismissed notice of an earlier session, until it is dismissed elsewhere (24m)", async () => {
    const db = databases.open();
    await db.meta.put(LEGS_NOTICE);
    render(withAppShell(<SessionScreen />, { db }));

    expect((await screen.findByText(LEGS_TEXT)).getAttribute("role")).toBe(
      "status",
    );
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
    expect(screen.queryByText("No workout in progress.")).toBeNull();
    expect(screen.queryByRole("button", { name: "OK" })).toBeNull();

    await dismissSessionExpiryNotice(inOtherWindow());

    expect(await screen.findByText("No workout in progress.")).toBeTruthy();
    expect(screen.queryByText(LEGS_TEXT)).toBeNull();
  });

  it("puts the notice about the session shown above a refusal, then moves on as it is dismissed (24n)", async () => {
    const { db, user, session } = await renderScreen();
    await type(user, SECOND_LOAD, "120");
    // Both writes held back from this window's live queries.
    await deleteRawRecord(DATABASE_NAME, STORE, session.id);
    await leaveField(user);
    await screen.findByText(ENDED);

    await db.meta.put({
      ...LEGS_NOTICE,
      value: {
        outcome: "discarded",
        workoutName: session.workoutName,
        startedAt: session.startedAt,
      },
    });
    expect(await screen.findByText(NOTICE_TEXT)).toBeTruthy();
    expect(screen.queryByText(ENDED)).toBeNull();
    expect(screen.getByText(NOT_SAVED)).toBeTruthy();

    await dismissSessionExpiryNotice(db);
    expect(await screen.findByText(ENDED)).toBeTruthy();
  });

  it.each([
    ["another name", { workoutName: "Legs" }],
    ["another start", { startedAt: "2026-11-01T12:00:00.000Z" }],
  ])(
    "puts a refusal above a notice with %s (24n, point 3)",
    async (_label, other) => {
      const { db, user, session } = await renderScreen();
      await db.meta.put({
        ...LEGS_NOTICE,
        value: {
          outcome: "discarded",
          workoutName: session.workoutName,
          startedAt: session.startedAt,
          ...other,
        },
      });
      await deleteRawRecord(DATABASE_NAME, STORE, session.id);

      await user.click(button("Add set, Bench press"));

      expect(await screen.findByText(ENDED)).toBeTruthy();
      expect(screen.queryByText(/automatically/)).toBeNull();
    },
  );

  it("keeps the summary above any notice (state 1)", async () => {
    const { db, user } = await renderScreen(doneSet);
    await db.meta.put(LEGS_NOTICE);
    await user.click(button("Finish workout"));
    await screen.findByRole("dialog");

    await user.click(button("Finish"));

    expect(await screen.findByText("Workout saved.")).toBeTruthy();
    expect(screen.queryByText(LEGS_TEXT)).toBeNull();
  });

  it("says an unsaved valid draft was lost when the session ends elsewhere", async () => {
    const { user, session } = await renderScreen();
    await type(user, SECOND_LOAD, "120");

    await inOtherWindow().workoutSessions.delete(session.id);

    expect(await screen.findByText("No workout in progress.")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(NOT_SAVED);
  });

  it.each([
    ["invalid", "abc"],
    ["no", ""],
  ])(
    "says nothing was lost with %s draft when the session ends elsewhere",
    async (_label, text) => {
      const { user, session } = await renderScreen();
      if (text) {
        await type(user, SECOND_LOAD, text);
      }

      await inOtherWindow().workoutSessions.delete(session.id);

      await screen.findByText("No workout in progress.");
      expect(screen.queryByText(NOT_SAVED)).toBeNull();
    },
  );

  it("ends from the stored values on expiry with a failed draft, notice first (19h)", async () => {
    const { db, user, session, bench } = await renderScreen(doneSet);
    const puts = spyOnStore(STORE, "put", (record: InProgressSession) =>
      record.exercises[0].sets.some(
        (set) => set.kind === "load" && set.loadKg === 20,
      ),
    );
    await type(user, LOAD, "20");
    await leaveField(user);
    await screen.findByText(SAVE_FAILED);
    expect(puts.failures).toBe(1);

    await act(() => expireWorkoutSession(db, NEXT_DAY));

    const notice = await screen.findByText(NOTICE_TEXT);
    const lost = screen.getByText(NOT_SAVED);
    expect(
      notice.compareDocumentPosition(lost) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
    expect(screen.queryByText(SAVE_FAILED)).toBeNull();
    expect(
      (await storedSession(session.id)).exercises[0].sets[0],
    ).toMatchObject({ loadKg: 10 });
    expect(await db.exercises.get(bench.id)).toMatchObject({
      measurement: bench.measurement,
    });
  });

  it("says it couldn't save, not that it ended, when it becomes unreadable with a draft pending (point 6)", async () => {
    const { user, session } = await renderScreen();
    await type(user, SECOND_LOAD, "120");
    const broken = { ...session, exercises: [] };

    await act(() => inOtherWindow().workoutSessions.put(broken));

    expect(await screen.findByText(SAVE_FAILED)).toBeTruthy();
    expect(
      screen.getByRole("region", {
        name: "Workout in progress that can't be read",
      }),
    ).toBeTruthy();
    expect(screen.queryByText(NOT_SAVED)).toBeNull();
    expect(screen.queryByText(ENDED)).toBeNull();
    expect(await storedSession(session.id)).toMatchObject({ exercises: [] });
  });

  it("gives a session that comes back after its end a clean editor", async () => {
    const { user, session } = await renderScreen();
    await type(user, SECOND_LOAD, "abc");
    await inOtherWindow().workoutSessions.delete(session.id);
    await screen.findByText("No workout in progress.");

    await inOtherWindow().workoutSessions.add(session);

    await screen.findByRole("button", { name: "Finish workout" });
    expect(textbox(SECOND_LOAD).value).toBe("10");
    expect(screen.queryAllByRole("alert")).toEqual([]);
  });
});

describe("StrictMode's double mount", () => {
  it("writes nothing on mount, and one value on leaving a field", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    const user = userEvent.setup();
    const puts = spyOnStore(STORE, "put");
    const { unmount } = render(
      <StrictMode>{withAppShell(<SessionScreen />, { db })}</StrictMode>,
    );
    await screen.findByRole("button", { name: "Finish workout" });

    await type(user, SECOND_LOAD, "120");
    await leaveField(user);
    await waitFor(async () =>
      expect(secondLoad(await storedSession(session.id))).toBe(120),
    );
    expect(puts.calls).toBe(1);

    await type(user, SECOND_LOAD, "130");
    unmount();
    await waitFor(async () =>
      expect(secondLoad(await storedSession(session.id))).toBe(130),
    );
    expect(puts.calls).toBe(2);
  });

  it("saves once on going to the background: one listener is left", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    const user = userEvent.setup();
    render(<StrictMode>{withAppShell(<SessionScreen />, { db })}</StrictMode>);
    await screen.findByRole("button", { name: "Finish workout" });
    const puts = spyOnStore(STORE, "put");
    await type(user, SECOND_LOAD, "120");

    goToBackground();

    await waitFor(async () =>
      expect(secondLoad(await storedSession(session.id))).toBe(120),
    );
    expect(puts.calls).toBe(1);
  });
});

describe("another field of the same session", () => {
  it("keeps a draft while another window changes other values", async () => {
    const { user, session } = await renderScreen();
    const running = textbox("Minutes for set 1 of Running");
    await type(user, SECOND_LOAD, "120");

    await inOtherWindow().workoutSessions.put(withRunningMinutes(session, 33));
    await waitFor(() => expect(running.value).toBe("33"));
    expect(textbox(SECOND_LOAD).value).toBe("120");
    await leaveField(user);

    await waitFor(async () =>
      expect((await storedSession(session.id)).exercises).toMatchObject([
        { sets: [{}, { loadKg: 120 }, {}] },
        { sets: [{ durationSec: 1980 }, {}] },
      ]),
    );
  });

  it("counts sets within the dialog from the saved record", async () => {
    const { user } = await renderScreen((s) =>
      withEntry(s, 0, { sets: [loadSet(10, 10)] }),
    );
    await user.click(button("Finish workout"));

    expect(
      within(await screen.findByRole("dialog")).getByText(
        /2 sets are not marked done/,
      ),
    ).toBeTruthy();
  });
});
