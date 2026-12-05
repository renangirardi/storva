import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { expireWorkoutSession } from "@/lib/db/expireWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { EXERCISE_MESSAGES } from "@/lib/domain/exercise";
import type {
  InProgressSession,
  SessionSet,
  WorkoutSession,
} from "@/lib/domain/workoutSession";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { deleteRawRecord, putRawRecord } from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  unreadableRecord,
  withEntry,
  withoutIds,
} from "@/testing/sessionFixtures";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-session-screen-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  // The screen checks expiry with the device clock; keep it on the start day.
  setDeviceClock(SAME_DAY);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

type User = ReturnType<typeof userEvent.setup>;

async function putInOtherWindow(session: WorkoutSession): Promise<void> {
  otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
  await otherWindow.workoutSessions.put(session);
}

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

function textbox(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name });
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

function checkbox(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("checkbox", { name });
}

/** One change event with the whole text, as a paste over a selection does. */
async function replaceText(user: User, input: HTMLInputElement, text: string) {
  if (text === "") {
    await user.clear(input);
    return;
  }
  await user.tripleClick(input);
  await user.paste(text);
}

/** Values are stored when their field loses focus (criterion 5). */
async function leaveField(user: User) {
  await user.click(document.body);
}

/** Saves and actions run in order, so any write before this one has run. */
async function writeSomethingElse(
  db: StorvaDatabase,
  user: User,
  sessionId: string,
) {
  await user.click(button("Mark exercise done, Running"));
  await waitFor(async () =>
    expect((await stored(db, sessionId)).exercises[1].done).toBe(true),
  );
}

async function stored(db: StorvaDatabase, id: string) {
  const record = await db.workoutSessions.get(id);
  if (!record) {
    throw new Error("The session record is gone");
  }
  return record;
}

function expectFieldError(input: HTMLInputElement, message: string): void {
  expect(input.getAttribute("aria-invalid")).toBe("true");
  const error = document.getElementById(
    input.getAttribute("aria-describedby") ?? "",
  );
  expect(error?.textContent).toBe(message);
  expect(error?.getAttribute("role")).toBe("alert");
}

function firstLoad(session: WorkoutSession): unknown {
  const [set] = session.exercises[0].sets;
  return set.kind === "load" && set.loadKg;
}

function firstReps(session: WorkoutSession): unknown {
  const [set] = session.exercises[0].sets;
  return set.kind === "load" && set.reps;
}

function doneSets(count: number): (s: InProgressSession) => InProgressSession {
  return (s) =>
    withEntry(s, 0, {
      sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i < count })),
    });
}

describe("SessionScreen", () => {
  describe("title colour (ui-palette-refresh criterion 5)", () => {
    it("colours the workout name title in the Workouts accent", async () => {
      await renderScreen();

      const title = screen.getByRole("heading", { level: 1 });
      expect(title.textContent).toBe("Push day");
      expect(title.style.color).toBe(toRgb(colors.accentWorkouts));
    });

    it("colours the Workout saved. title in the Workouts accent", async () => {
      const { user } = await renderScreen(doneSets(1));
      await user.click(button("Finish workout"));
      await user.click(await screen.findByRole("button", { name: "Finish" }));
      await screen.findByText("Workout saved.");

      expect(screen.getByRole("heading", { level: 1 }).style.color).toBe(
        toRgb(colors.accentWorkouts),
      );
    });

    it("colours the Workout title with no session in progress in the Workouts accent", async () => {
      render(withAppShell(<SessionScreen />, { db: databases.open() }));
      await screen.findByText("No workout in progress.");

      const title = screen.getByRole("heading", { level: 1 });
      expect(title.textContent).toBe("Workout");
      expect(title.style.color).toBe(toRgb(colors.accentWorkouts));
    });
  });

  describe("layout and names (scope item 4)", () => {
    it("shows each exercise with its progress, rest and sets, in order", async () => {
      await renderScreen();

      expect(
        screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
      ).toEqual(["Bench press", "Running"]);
      const bench = within(screen.getByRole("region", { name: "Bench press" }));
      expect(bench.getByText("0 of 3 sets done")).toBeTruthy();
      expect(bench.getAllByText(/^Set \d$/).map((s) => s.textContent)).toEqual([
        "Set 1",
        "Set 2",
        "Set 3",
      ]);
      expect(textbox("Rest (seconds) for Bench press").value).toBe("90");
      expect(textbox("Load (kg) for set 2 of Bench press").value).toBe("10");
      expect(textbox("Reps for set 2 of Bench press").value).toBe("10");
      expect(textbox("Minutes for set 2 of Running").value).toBe("30");
      expect(textbox("Seconds for set 2 of Running").value).toBe("0");
    });

    it("asks for the right keyboard on each field", async () => {
      await renderScreen();

      expect(
        [
          "Load (kg) for set 1 of Bench press",
          "Reps for set 1 of Bench press",
          "Rest (seconds) for Bench press",
          "Minutes for set 1 of Running",
        ].map((name) => textbox(name).getAttribute("inputmode")),
      ).toEqual(["decimal", "numeric", "numeric", "numeric"]);
    });

    it("gives every control an accessible name that starts with its visible label (WCAG 2.5.3)", async () => {
      await renderScreen();
      const pairs: { visible: string; name: string }[] = [];
      const record = (name: string, element: Element) => {
        const visible =
          element instanceof HTMLInputElement
            ? (element.labels?.[0]?.firstChild?.textContent ?? "")
            : (element.textContent ?? "");
        pairs.push({ visible: visible.trim(), name });
        return true;
      };

      screen.queryAllByRole("button", { name: record });
      screen.queryAllByRole("textbox", { name: record });

      expect(pairs.length).toBeGreaterThan(10);
      for (const { visible, name } of pairs) {
        expect(name.startsWith(visible)).toBe(true);
      }
    });

    it("names each Done checkbox after its set and exercise, with Done as the visible label", async () => {
      await renderScreen();

      const done = checkbox("Done, set 2 of Bench press");
      expect(done.closest("label")?.textContent).toBe("Done");
    });

    it("shows names with markup as plain text", async () => {
      await renderScreen((s) => ({
        ...s,
        workoutName: "<b>Legs</b>",
        exercises: s.exercises.with(0, {
          ...s.exercises[0],
          exerciseName: "<i>Squat</i>",
        }),
      }));
      // The heading changes with the record.
      expect(
        await screen.findByRole("heading", { level: 1, name: "<b>Legs</b>" }),
      ).toBeTruthy();
      expect(document.querySelector("main b, b, i")).toBeNull();
    });
  });

  describe("saving each change (criterion 5)", () => {
    it("stores set 3's new load and reps on that set only", async () => {
      const { db, user, session } = await renderScreen();

      await replaceText(
        user,
        textbox("Load (kg) for set 3 of Bench press"),
        "12",
      );
      await replaceText(user, textbox("Reps for set 3 of Bench press"), "8");
      await leaveField(user);

      await waitFor(async () =>
        expect(
          withoutIds((await stored(db, session.id)).exercises[0].sets),
        ).toEqual([
          { kind: "load", loadKg: 10, reps: 10, done: false },
          { kind: "load", loadKg: 10, reps: 10, done: false },
          { kind: "load", loadKg: 12, reps: 8, done: false },
        ]),
      );
    });

    it("stores a load typed with a comma as 12.5", async () => {
      const { db, user, session } = await renderScreen();

      await user.clear(textbox("Load (kg) for set 1 of Bench press"));
      await user.type(textbox("Load (kg) for set 1 of Bench press"), "12,5");
      await leaveField(user);

      await waitFor(async () =>
        expect(
          (await stored(db, session.id)).exercises[0].sets[0],
        ).toMatchObject({ loadKg: 12.5 }),
      );
    });

    it("stores Running set 2 at 25 min 0 s as 1500 seconds", async () => {
      const { db, user, session } = await renderScreen();

      await replaceText(user, textbox("Minutes for set 2 of Running"), "25");
      await leaveField(user);

      await waitFor(async () =>
        expect(
          (await stored(db, session.id)).exercises[1].sets[1],
        ).toMatchObject({ durationSec: 1500 }),
      );
    });

    it("stores Bench press rest 120", async () => {
      const { db, user, session } = await renderScreen();

      await replaceText(user, textbox("Rest (seconds) for Bench press"), "120");
      await leaveField(user);

      await waitFor(async () =>
        expect((await stored(db, session.id)).exercises[0].restSec).toBe(120),
      );
    });

    it("shows the stored values again after a reload", async () => {
      const { db, user, session, unmount } = await renderScreen();
      await replaceText(user, textbox("Rest (seconds) for Bench press"), "120");
      await leaveField(user);
      await waitFor(async () =>
        expect((await stored(db, session.id)).exercises[0].restSec).toBe(120),
      );

      unmount();
      render(withAppShell(<SessionScreen />, { db }));

      expect(
        (
          await screen.findByRole<HTMLInputElement>("textbox", {
            name: "Rest (seconds) for Bench press",
          })
        ).value,
      ).toBe("120");
    });
  });

  describe("invalid input (criterion 6)", () => {
    it.each([
      [
        "Load (kg) for set 1 of Bench press",
        "",
        EXERCISE_MESSAGES.loadRequired,
      ],
      [
        "Load (kg) for set 1 of Bench press",
        "abc",
        EXERCISE_MESSAGES.loadNotANumber,
      ],
      ["Load (kg) for set 1 of Bench press", "-1", EXERCISE_MESSAGES.loadRange],
      [
        "Load (kg) for set 1 of Bench press",
        "500.25",
        EXERCISE_MESSAGES.loadRange,
      ],
      [
        "Load (kg) for set 1 of Bench press",
        "10.1",
        EXERCISE_MESSAGES.loadStep,
      ],
      [
        "Load (kg) for set 1 of Bench press",
        "1,2.5",
        EXERCISE_MESSAGES.loadNotANumber,
      ],
      ["Reps for set 1 of Bench press", "", EXERCISE_MESSAGES.repsRequired],
      ["Reps for set 1 of Bench press", "0", EXERCISE_MESSAGES.repsRange],
      ["Reps for set 1 of Bench press", "101", EXERCISE_MESSAGES.repsRange],
      ["Reps for set 1 of Bench press", "8.5", EXERCISE_MESSAGES.repsRange],
      ["Rest (seconds) for Bench press", "", EXERCISE_MESSAGES.restRequired],
      [
        "Rest (seconds) for Bench press",
        "90.5",
        EXERCISE_MESSAGES.restNotWhole,
      ],
      [
        "Rest (seconds) for Bench press",
        "1:30",
        EXERCISE_MESSAGES.restNotWhole,
      ],
      ["Rest (seconds) for Bench press", "-1", EXERCISE_MESSAGES.restRange],
      ["Rest (seconds) for Bench press", "1801", EXERCISE_MESSAGES.restRange],
    ])(
      "%s = %j stores nothing and shows %j below the field",
      async (label, text, message) => {
        const { db, user, session } = await renderScreen();
        const before = await stored(db, session.id);

        await replaceText(user, textbox(label), text);
        await leaveField(user);
        await writeSomethingElse(db, user, session.id);

        expectFieldError(textbox(label), message);
        expect(textbox(label).value).toBe(text);
        expect((await stored(db, session.id)).exercises[0]).toEqual(
          before.exercises[0],
        );
      },
    );

    it.each<[string, [string, string][], string]>([
      [
        "both fields empty",
        [
          ["Minutes", ""],
          ["Seconds", ""],
        ],
        EXERCISE_MESSAGES.durationRequired,
      ],
      ["0:00", [["Minutes", "0"]], EXERCISE_MESSAGES.durationRange],
      ["seconds 60", [["Seconds", "60"]], EXERCISE_MESSAGES.secondsRange],
      [
        "minutes 1.5",
        [["Minutes", "1.5"]],
        EXERCISE_MESSAGES.wholeMinutesSeconds,
      ],
    ])(
      "duration %s stores nothing and shows its message",
      async (_l, steps, message) => {
        const { db, user, session } = await renderScreen();
        const before = await stored(db, session.id);

        for (const [part, text] of steps) {
          await replaceText(
            user,
            textbox(`${part} for set 1 of Running`),
            text,
          );
        }
        await leaveField(user);
        await writeSomethingElse(db, user, session.id);

        expect(
          within(screen.getByRole("region", { name: "Running" })).getByRole(
            "alert",
          ).textContent,
        ).toBe(message);
        expect((await stored(db, session.id)).exercises[1].sets).toEqual(
          before.exercises[1].sets,
        );
      },
    );

    it("duration 240:01 stores nothing after the valid 240:00 before it", async () => {
      const { db, user, session } = await renderScreen();
      await replaceText(user, textbox("Minutes for set 1 of Running"), "240");
      await leaveField(user);
      await waitFor(async () =>
        expect(
          (await stored(db, session.id)).exercises[1].sets[0],
        ).toMatchObject({ durationSec: 14400 }),
      );
      const before = await stored(db, session.id);

      await replaceText(user, textbox("Seconds for set 1 of Running"), "1");
      await leaveField(user);
      await writeSomethingElse(db, user, session.id);

      expect(
        within(screen.getByRole("region", { name: "Running" })).getByRole(
          "alert",
        ).textContent,
      ).toBe(EXERCISE_MESSAGES.durationRange);
      expect((await stored(db, session.id)).exercises[1].sets).toEqual(
        before.exercises[1].sets,
      );
    });

    it("shows the last valid value after a reload, not the invalid text", async () => {
      const { db, user, unmount } = await renderScreen();
      await replaceText(user, textbox("Reps for set 1 of Bench press"), "101");

      unmount();
      render(withAppShell(<SessionScreen />, { db }));

      expect(
        (
          await screen.findByRole<HTMLInputElement>("textbox", {
            name: "Reps for set 1 of Bench press",
          })
        ).value,
      ).toBe("10");
    });

    it("keeps invalid text and its message when the field loses focus", async () => {
      const { user } = await renderScreen();
      await replaceText(user, textbox("Reps for set 1 of Bench press"), "abc");

      await user.tab();

      expect(textbox("Reps for set 1 of Bench press").value).toBe("abc");
      expectFieldError(
        textbox("Reps for set 1 of Bench press"),
        EXERCISE_MESSAGES.repsRange,
      );
    });

    it("clears the message once the field holds a valid value again", async () => {
      const { user } = await renderScreen();
      await replaceText(user, textbox("Reps for set 1 of Bench press"), "abc");

      await replaceText(user, textbox("Reps for set 1 of Bench press"), "9");

      expect(
        textbox("Reps for set 1 of Bench press").getAttribute("aria-invalid"),
      ).toBeNull();
    });

    it.each<[string, string, (s: WorkoutSession) => unknown]>([
      ["Load (kg) for set 1 of Bench press", "0", firstLoad],
      ["Load (kg) for set 1 of Bench press", "500", firstLoad],
      ["Reps for set 1 of Bench press", "1", firstReps],
      ["Reps for set 1 of Bench press", "100", firstReps],
      ["Rest (seconds) for Bench press", "0", (s) => s.exercises[0].restSec],
      ["Rest (seconds) for Bench press", "1800", (s) => s.exercises[0].restSec],
    ])("stores the boundary %s = %s", async (label, text, pick) => {
      const { db, user, session } = await renderScreen();

      await replaceText(user, textbox(label), text);
      await leaveField(user);

      await waitFor(async () =>
        expect(pick(await stored(db, session.id))).toBe(Number(text)),
      );
      expect(textbox(label).getAttribute("aria-invalid")).toBeNull();
    });

    it("stores the duration boundaries 0:01 and 4:00:00", async () => {
      const { db, user, session } = await renderScreen();

      await replaceText(user, textbox("Minutes for set 1 of Running"), "0");
      await replaceText(user, textbox("Seconds for set 1 of Running"), "1");
      await replaceText(user, textbox("Minutes for set 2 of Running"), "240");
      await leaveField(user);

      await waitFor(async () =>
        expect(
          (await stored(db, session.id)).exercises[1].sets.map(
            (s) => s.kind === "duration" && s.durationSec,
          ),
        ).toEqual([1, 14400]),
      );
    });
  });

  describe("marking done (criterion 7)", () => {
    it("marks the exercise done once all three sets are checked", async () => {
      const { db, user, session } = await renderScreen();

      for (const n of [1, 2, 3]) {
        await user.click(checkbox(`Done, set ${n} of Bench press`));
      }

      const region = within(
        screen.getByRole("region", { name: "Bench press" }),
      );
      expect(await region.findByText("3 of 3 sets done")).toBeTruthy();
      expect(region.getByText("Done", { selector: "span" })).toBeTruthy();
      await waitFor(async () =>
        expect((await stored(db, session.id)).exercises[0].done).toBe(true),
      );
    });

    it("makes the exercise not done when one set is unchecked", async () => {
      const { db, user, session } = await renderScreen((s) =>
        withEntry(doneSets(3)(s), 0, { done: true }),
      );

      await user.click(checkbox("Done, set 2 of Bench press"));

      await waitFor(async () =>
        expect((await stored(db, session.id)).exercises[0].done).toBe(false),
      );
      expect(
        await screen.findByRole("button", {
          name: "Mark exercise done, Bench press",
        }),
      ).toBeTruthy();
    });

    it("marks the exercise done by hand, leaving every set's done unchanged", async () => {
      const { db, user, session } = await renderScreen(doneSets(1));

      await user.click(button("Mark exercise done, Bench press"));

      await waitFor(async () =>
        expect((await stored(db, session.id)).exercises[0].done).toBe(true),
      );
      expect(
        (await stored(db, session.id)).exercises[0].sets.map((s) => s.done),
      ).toEqual([true, false, false]);
      expect(
        await screen.findByRole("button", {
          name: "Mark exercise not done, Bench press",
        }),
      ).toBeTruthy();
    });

    it("keeps a done set editable", async () => {
      const { db, user, session } = await renderScreen(doneSets(1));

      await replaceText(user, textbox("Reps for set 1 of Bench press"), "7");
      await leaveField(user);

      await waitFor(async () =>
        expect(
          (await stored(db, session.id)).exercises[0].sets[0],
        ).toMatchObject({ reps: 7, done: true }),
      );
    });
  });

  describe("adding and removing sets (criterion 8)", () => {
    it("appends set 4 as a copy of set 3 (12 kg x 8), not done", async () => {
      const { db, user, session } = await renderScreen((s) =>
        withEntry(s, 0, {
          sets: [loadSet(10, 10), loadSet(10, 10), loadSet(12, 8)],
        }),
      );

      await user.click(button("Add set, Bench press"));

      expect(await screen.findByText("Set 4")).toBeTruthy();
      expect(textbox("Load (kg) for set 4 of Bench press").value).toBe("12");
      expect(textbox("Reps for set 4 of Bench press").value).toBe("8");
      expect(checkbox("Done, set 4 of Bench press").checked).toBe(false);
      await waitFor(async () =>
        expect((await stored(db, session.id)).exercises[0].sets).toHaveLength(
          4,
        ),
      );
    });

    it("keeps focus on Add set as it becomes unavailable at 20, with the hint", async () => {
      const nineteen: SessionSet[] = Array.from({ length: 19 }, () =>
        loadSet(10, 10, false),
      );
      const { db, user, session } = await renderScreen((s) =>
        withEntry(s, 0, { sets: nineteen }),
      );

      await user.click(button("Add set, Bench press"));

      await waitFor(() =>
        expect(
          button("Add set, Bench press").getAttribute("aria-disabled"),
        ).toBe("true"),
      );
      const add = button("Add set, Bench press");
      expect(document.activeElement).toBe(add);
      expect(
        document.getElementById(add.getAttribute("aria-describedby") ?? "")
          ?.textContent,
      ).toBe("An exercise can have at most 20 sets.");

      await user.click(add);

      expect((await stored(db, session.id)).exercises[0].sets).toHaveLength(20);
    });

    it("removes set 4 with Remove last set", async () => {
      const { db, user, session } = await renderScreen((s) =>
        withEntry(s, 0, {
          sets: [
            loadSet(10, 10),
            loadSet(10, 10),
            loadSet(12, 8),
            loadSet(12, 8),
          ],
        }),
      );

      await user.click(button("Remove last set, Bench press"));

      await waitFor(() => expect(screen.queryByText("Set 4")).toBeNull());
      expect((await stored(db, session.id)).exercises[0].sets).toHaveLength(3);
    });

    it("keeps focus on Remove last set as it becomes unavailable at one set, and does nothing then", async () => {
      const { db, user, session } = await renderScreen((s) =>
        withEntry(s, 0, { sets: [loadSet(10, 10), loadSet(10, 10)] }),
      );

      await user.click(button("Remove last set, Bench press"));
      await waitFor(() =>
        expect(
          button("Remove last set, Bench press").getAttribute("aria-disabled"),
        ).toBe("true"),
      );
      expect(document.activeElement).toBe(
        button("Remove last set, Bench press"),
      );

      await user.click(button("Remove last set, Bench press"));

      expect((await stored(db, session.id)).exercises[0].sets).toHaveLength(1);
    });
  });

  describe("finish preconditions (criterion 11)", () => {
    it("refuses with a field still invalid, focusing it and writing nothing", async () => {
      const { db, user, session } = await renderScreen(doneSets(1));
      await replaceText(user, textbox("Reps for set 2 of Bench press"), "0");
      const before = await stored(db, session.id);

      await user.click(button("Finish workout"));

      const message = await screen.findByText(
        "Fix the highlighted fields before finishing.",
      );
      expect(message.getAttribute("role")).toBe("alert");
      await waitFor(() =>
        expect(document.activeElement).toBe(
          textbox("Reps for set 2 of Bench press"),
        ),
      );
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await stored(db, session.id)).toEqual(before);
    });

    it("focuses the first invalid field top to bottom", async () => {
      const { user } = await renderScreen(doneSets(1));
      await replaceText(user, textbox("Minutes for set 1 of Running"), "1.5");
      await replaceText(
        user,
        textbox("Load (kg) for set 3 of Bench press"),
        "x",
      );

      await user.click(button("Finish workout"));

      await waitFor(() =>
        expect(document.activeElement).toBe(
          textbox("Load (kg) for set 3 of Bench press"),
        ),
      );
    });

    it("focuses the minutes part of an invalid duration", async () => {
      const { user } = await renderScreen(doneSets(1));
      await replaceText(user, textbox("Minutes for set 1 of Running"), "1.5");

      await user.click(button("Finish workout"));

      await waitFor(() =>
        expect(document.activeElement).toBe(
          textbox("Minutes for set 1 of Running"),
        ),
      );
    });

    it("refuses when no set is done, writing nothing", async () => {
      const { db, user, session } = await renderScreen();

      await user.click(button("Finish workout"));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Mark at least one set done, or discard the workout.",
      );
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await stored(db, session.id)).toEqual(session);
    });
  });

  describe("finishing (criteria 12, 13, 16 and 18)", () => {
    async function readyToFinish() {
      return renderScreen((s) =>
        withEntry(
          withEntry(s, 0, {
            sets: [loadSet(10, 10), loadSet(10, 10), loadSet(12, 8, false)],
          }),
          1,
          { restSec: 75 },
        ),
      );
    }

    it("asks for confirmation, counting the sets that won't count", async () => {
      const { user } = await readyToFinish();

      await user.click(button("Finish workout"));

      expect((await screen.findByRole("dialog")).textContent).toContain(
        "Finish this workout? Exercise defaults will be updated from the sets marked done. 3 sets are not marked done and won't count.",
      );
      expect(document.activeElement).toBe(button("Cancel"));
    });

    it("changes nothing on Cancel", async () => {
      const { db, user, session } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");

      await user.click(button("Cancel"));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await stored(db, session.id)).toEqual(session);
    });

    it("finishes, shows Workout saved. with focus and one line per exercise, then a Home link", async () => {
      const { db, user, session, bench, running } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");

      await user.click(button("Finish"));

      const saved = await screen.findByText("Workout saved.");
      expect(saved.getAttribute("role")).toBe("status");
      await waitFor(() => expect(document.activeElement).toBe(saved));
      expect(
        within(screen.getByRole("list"))
          .getAllByRole("listitem")
          .map((li) => li.textContent),
      ).toEqual([
        "Bench press: 10 kg x 10 reps · rest 90s",
        "Running: no sets done, defaults unchanged",
      ]);
      expect(
        screen.getByRole("link", { name: "Home" }).getAttribute("href"),
      ).toBe("/");
      expect(await stored(db, session.id)).toMatchObject({
        status: "finished",
      });
      expect(await db.exercises.get(running.id)).toEqual(running);
      expect((await db.exercises.get(bench.id))?.measurement).toEqual(
        bench.measurement,
      );
    });

    it("finishes once for a double tap on Finish in the dialog", async () => {
      const { db, user } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      const update = vi.spyOn(db.exercises, "update");
      const confirm = button("Finish");

      fireEvent.click(confirm);
      fireEvent.click(confirm);

      expect(await screen.findByText("Workout saved.")).toBeTruthy();
      expect(update).toHaveBeenCalledTimes(1);
    });

    it("shows Couldn't finish and keeps the session in progress when the write fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { db, user, session, bench } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      vi.spyOn(db.exercises, "update").mockRejectedValueOnce(
        new Error("Quota exceeded"),
      );

      await user.click(button("Finish"));

      expect(
        await screen.findByText("Couldn't finish the workout. Try again."),
      ).toBeTruthy();
      vi.restoreAllMocks();
      expect(await stored(db, session.id)).toEqual(session);
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(button("Finish workout")).toBeTruthy();
    });

    it("writes nothing when another window already finished it, before this window has seen that", async () => {
      const { db, user, session, bench } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      // Not yet seen by this window's live query.
      await putRawRecord(DATABASE_NAME, "workout_sessions", {
        ...session,
        status: "finished",
        finishedAt: SAME_DAY.toISOString(),
      });

      await user.click(button("Finish"));

      // The transaction re-read the session and wrote nothing.
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(await stored(db, session.id)).toEqual({
        ...session,
        status: "finished",
        finishedAt: SAME_DAY.toISOString(),
      });
    });

    it("still says so once the other window's finish reaches this one", async () => {
      const { user, session } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      const finished: WorkoutSession = {
        ...session,
        status: "finished",
        finishedAt: SAME_DAY.toISOString(),
      };
      await putRawRecord(DATABASE_NAME, "workout_sessions", { ...finished });
      await user.click(button("Finish"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

      // The other window's change notification arrives. A put always notifies;
      // an update that changes nothing would not.
      await putInOtherWindow(finished);

      expect(
        await screen.findByText(
          "This workout was already finished or discarded in another window.",
        ),
      ).toBeTruthy();
    });

    it("keeps the message above an unreadable record (scope item 9a)", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const { db, user, session } = await readyToFinish();
      await addRawSessions(db, unreadableRecord());
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      await deleteRawRecord(DATABASE_NAME, "workout_sessions", session.id);
      await user.click(button("Finish"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

      await db.workoutSessions.delete(session.id);

      const message = await screen.findByText(
        "This workout was already finished or discarded in another window.",
      );
      const section = screen.getByRole("region", {
        name: "Workout in progress that can't be read",
      });
      expect(
        message.compareDocumentPosition(section) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("still says so once another window's discard reaches this one", async () => {
      const { db, user, session, bench } = await readyToFinish();
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      await deleteRawRecord(DATABASE_NAME, "workout_sessions", session.id);

      await user.click(button("Finish"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      // The other window's change notification arrives.
      await db.workoutSessions.delete(session.id);

      expect(
        await screen.findByText(
          "This workout was already finished or discarded in another window.",
        ),
      ).toBeTruthy();
      expect(await db.exercises.get(bench.id)).toEqual(bench);
      expect(await db.workoutSessions.count()).toBe(0);
    });

    it("shows No workout in progress. when another window finishes it (live)", async () => {
      const { session } = await readyToFinish();
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      await otherWindow.workoutSessions.update(session.id, {
        status: "finished",
        finishedAt: SAME_DAY.toISOString(),
      });

      expect(await screen.findByText("No workout in progress.")).toBeTruthy();
    });
  });

  describe("other windows (Edge cases)", () => {
    it("shows a change made in another window", async () => {
      const { session } = await renderScreen();
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      await otherWindow.workoutSessions.update(session.id, {
        exercises: session.exercises.with(0, {
          ...session.exercises[0],
          restSec: 45,
        }),
      });

      await waitFor(() =>
        expect(textbox("Rest (seconds) for Bench press").value).toBe("45"),
      );
    });
  });

  describe("write failure (scope item 7)", () => {
    it("keeps what was typed, shows the message, and drops it after the next good write", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { db, user } = await renderScreen();
      vi.spyOn(db.workoutSessions, "update").mockRejectedValueOnce(
        new Error("Quota exceeded"),
      );

      await replaceText(user, textbox("Rest (seconds) for Bench press"), "100");
      await leaveField(user);

      expect(
        await screen.findByText("Couldn't save your last change. Try again."),
      ).toBeTruthy();
      expect(textbox("Rest (seconds) for Bench press").value).toBe("100");

      await replaceText(user, textbox("Rest (seconds) for Bench press"), "110");
      await leaveField(user);

      await waitFor(() =>
        expect(
          screen.queryByText("Couldn't save your last change. Try again."),
        ).toBeNull(),
      );
    });
  });

  describe("a session that becomes unreadable while open (scope item 9a)", () => {
    const EXPLANATION = /^storva can't read this workout in progress/;

    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    async function becomeUnreadable(session: InProgressSession) {
      const broken = { ...session, exercises: [] };
      await putRawRecord(DATABASE_NAME, "workout_sessions", broken);
      return broken;
    }

    it("keeps Couldn't save after the editor is replaced, and writes nothing", async () => {
      const { db, user, session } = await renderScreen();
      const broken = await becomeUnreadable(session);

      await replaceText(user, textbox("Rest (seconds) for Bench press"), "100");
      await leaveField(user);
      expect(
        await screen.findByText("Couldn't save your last change. Try again."),
      ).toBeTruthy();
      await putInOtherWindow(broken);

      expect(await screen.findByText(EXPLANATION)).toBeTruthy();
      expect(
        screen.getByText("Couldn't save your last change. Try again."),
      ).toBeTruthy();
      expect(await stored(db, session.id)).toEqual(broken);
    });

    it("keeps Couldn't finish after the editor is replaced, and writes nothing", async () => {
      const { db, user, session, bench } = await renderScreen(doneSets(1));
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");
      const broken = await becomeUnreadable(session);

      await user.click(button("Finish"));
      await screen.findByText("Couldn't finish the workout. Try again.");
      await putInOtherWindow(broken);

      expect(await screen.findByText(EXPLANATION)).toBeTruthy();
      expect(
        screen.getByText("Couldn't finish the workout. Try again."),
      ).toBeTruthy();
      expect(await stored(db, session.id)).toEqual(broken);
      expect(await db.exercises.get(bench.id)).toEqual(bench);
    });
  });

  describe("discarding (criterion 10)", () => {
    it("asks first, then deletes the session and opens Home", async () => {
      const { db, user, bench, running } = await renderScreen(doneSets(2));

      await user.click(button("Discard workout"));
      expect((await screen.findByRole("dialog")).textContent).toContain(
        "Discard this workout? The sets you entered will be lost. Exercise defaults stay as they are.",
      );
      expect(document.activeElement).toBe(button("Cancel"));
      await user.click(button("Discard"));

      await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/"));
      expect(await db.workoutSessions.count()).toBe(0);
      expect(await db.exercises.toArray()).toEqual([bench, running]);
    });
  });

  describe("no session (criterion 24)", () => {
    it("shows No workout in progress. and a Home link, writing nothing", async () => {
      const db = databases.open();

      render(withAppShell(<SessionScreen />, { db }));

      const message = await screen.findByText("No workout in progress.");
      expect(message.getAttribute("role")).toBe("status");
      expect(
        screen.getByRole("link", { name: "Home" }).getAttribute("href"),
      ).toBe("/");
      expect(await db.workoutSessions.count()).toBe(0);
      expect(await db.meta.count()).toBe(0);
    });

    it("renders nothing before the database is open", () => {
      const { container } = render(withAppShell(<SessionScreen />));

      expect(container.innerHTML).toBe("");
    });
  });

  describe("expiry while open (criterion 19f)", () => {
    it("shows the notice text and a Home link when the session expires while the screen is open", async () => {
      const { db } = await renderScreen(doneSets(1));

      // What the app shell's foreground check does on a later date.
      await expireWorkoutSession(db, NEXT_DAY);

      expect(
        await screen.findByText(
          'Your "Push day" workout from 30 Nov 2026 was finished automatically because the day changed. Exercise defaults were updated from the sets marked done.',
        ),
      ).toBeTruthy();
      expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
    });

    it("expires a session from an earlier day when opened, and shows the notice", async () => {
      const db = databases.open();
      await seedPushDaySession(db);
      setDeviceClock(NEXT_DAY);

      render(withAppShell(<SessionScreen />, { db }));

      expect(
        await screen.findByText(
          'Your "Push day" workout from 30 Nov 2026 was discarded automatically because the day changed and no set was marked done.',
        ),
      ).toBeTruthy();
      expect(await db.workoutSessions.count()).toBe(0);
    });

    it("shows an older undismissed notice once the session shown is gone (scope item 4, state 4)", async () => {
      const db = databases.open();
      await db.meta.put({
        key: "sessionExpiryNotice",
        value: {
          outcome: "finished",
          workoutName: "Legs",
          startedAt: "2026-11-01T10:00:00.000Z",
        },
      });
      const { session } = await seedPushDaySession(db);
      render(withAppShell(<SessionScreen />, { db }));
      await screen.findByRole("heading", { level: 1, name: "Push day" });

      await db.workoutSessions.delete(session.id);

      expect(
        await screen.findByText(
          'Your "Legs" workout from 1 Nov 2026 was finished automatically because the day changed. Exercise defaults were updated from the sets marked done.',
        ),
      ).toBeTruthy();
      expect(screen.queryByText("No workout in progress.")).toBeNull();
    });
  });

  describe("accessibility (criterion 27)", () => {
    it("has no detectable violations on the session screen", async () => {
      const { container } = await renderScreen();

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations with field errors and the finish message", async () => {
      const { user, container } = await renderScreen(doneSets(1));
      await replaceText(user, textbox("Reps for set 1 of Bench press"), "0");
      await replaceText(user, textbox("Minutes for set 1 of Running"), "1.5");
      await user.click(button("Finish workout"));
      await screen.findByText("Fix the highlighted fields before finishing.");

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations with the finish dialog open", async () => {
      const { user, container } = await renderScreen(doneSets(1));
      await user.click(button("Finish workout"));
      await screen.findByRole("dialog");

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations on Workout saved.", async () => {
      const { user, container } = await renderScreen(doneSets(1));
      await user.click(button("Finish workout"));
      await user.click(await screen.findByRole("button", { name: "Finish" }));
      await screen.findByText("Workout saved.");

      expect(await axe(container)).toHaveNoViolations();
    });
  });
});
