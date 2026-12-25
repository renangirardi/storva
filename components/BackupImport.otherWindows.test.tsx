import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "@/lib/db/getSessionExpiryNotice";
import { replaceAllData } from "@/lib/db/replaceAllData";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { storedData } from "@/testing/backupFixtures";
import { loadExercise } from "@/testing/exerciseFixtures";
import { restBeeperWithReset } from "@/testing/pageBeeperReset";
import {
  advance,
  bar,
  ENDS_AT,
  oscillators,
  renderScreen,
  setUpBeepScreen,
  START,
  startButton,
  status,
  stopButton,
  tearDownBeepScreen,
} from "@/testing/restBeepScreen";
import { findOpenField, shownField } from "@/testing/sessionFields";
import {
  loadSet,
  sessionOf,
  STARTED_AT,
  withEntry,
} from "@/testing/sessionFixtures";
import { flushEffects } from "@/testing/waits";
import { storedWorkout } from "@/testing/workoutFixtures";
import type { InProgressSession } from "@/lib/domain/workoutSession";

// `/session` open here; the import is made on a second connection to the same
// database, as another storva window would make it.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));
vi.mock("@/lib/platform/restBeeper", (importOriginal) =>
  restBeeperWithReset(importOriginal),
);

const FIELD = "Load (kg) for set 2 of Bench press";
const NOT_SAVED = "Your last change wasn't saved.";
let importer: StorvaDatabase | undefined;

beforeEach(setUpBeepScreen);

afterEach(async () => {
  importer?.close();
  await tearDownBeepScreen();
});

/** The screen with a running rest timer and the data a backup of it holds. */
async function runningRest() {
  const view = await renderScreen();
  await view.user.click(startButton());
  expect(stopButton()).toBeTruthy();
  importer = new StorvaDatabase({ name: view.db.name });
  const data = await storedData(importer);
  return { ...view, data, importer };
}

async function typeLoad(
  user: Awaited<ReturnType<typeof runningRest>>["user"],
  text: string,
) {
  const field = await findOpenField(FIELD);
  await user.clear(field);
  await user.type(field, text);
}

/** Past the end of the run, in one tick. */
function passTheEnd() {
  vi.setSystemTime(ENDS_AT - 100);
  advance(500);
}

describe("another window on /session (data-import criterion 5)", () => {
  it("says there is no workout, and stops the timer without a beep", async () => {
    const view = await runningRest();

    await replaceAllData(view.importer, { ...view.data, workoutSessions: [] });

    expect(await screen.findByText("No workout in progress.")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Rest timer" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    // The timer's interval is cleared by an effect, run after the DOM change.
    flushEffects();
    passTheEnd();
    expect(oscillators()).toEqual([]);
  });

  it("also says a value being typed wasn't saved", async () => {
    const view = await runningRest();
    await typeLoad(view.user, "55");

    await replaceAllData(view.importer, { ...view.data, workoutSessions: [] });

    expect(await screen.findByText("No workout in progress.")).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toBe(NOT_SAVED);
    expect(await view.db.workoutSessions.count()).toBe(0);
  });

  it("shows an undismissed expiry notice instead", async () => {
    const view = await runningRest();
    await view.db.meta.put({
      key: SESSION_EXPIRY_NOTICE_META_KEY,
      value: {
        outcome: "discarded",
        workoutName: "Arms",
        startedAt: STARTED_AT.toISOString(),
      },
    });

    await replaceAllData(view.importer, { ...view.data, workoutSessions: [] });

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "Workout",
      ),
    );
    expect(await screen.findByText(/Arms/)).toBeTruthy();
    expect(screen.queryByText("No workout in progress.")).toBeNull();
  });

  function changed(data: { workoutSessions: unknown[] }) {
    const session = data.workoutSessions[0] as InProgressSession;
    const [first, second, third] = session.exercises[0].sets;
    return {
      session,
      backup: withEntry(session, 0, {
        sets: [
          { ...first, ...{ loadKg: 42.5 } },
          { ...second, ...{ loadKg: 33 } },
          third,
        ],
      }),
    };
  }

  it("shows the backup's sets of the same workout; the timer keeps going", async () => {
    const view = await runningRest();
    const { backup } = changed(view.data);
    await typeLoad(view.user, "55");

    await replaceAllData(view.importer, {
      ...view.data,
      workoutSessions: [backup],
    });

    await waitFor(() => expect(document.body.textContent).toContain("42.5"));
    expect(shownField(FIELD).value).toBe("55");
    expect(stopButton()).toBeTruthy();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    passTheEnd();
    expect(status().textContent).toBe("Rest over");
    expect(oscillators().length).toBeGreaterThan(0);
  });

  it("saves a value typed before the import over the backup's", async () => {
    const view = await runningRest();
    const { backup, session } = changed(view.data);
    await typeLoad(view.user, "55");
    await replaceAllData(view.importer, {
      ...view.data,
      workoutSessions: [backup],
    });
    await waitFor(() => expect(document.body.textContent).toContain("42.5"));

    await act(async () => {
      fireEvent.blur(shownField(FIELD));
    });

    await waitFor(async () => {
      const stored = await view.db.workoutSessions.get(session.id);
      const [first, second] = (stored as InProgressSession).exercises[0].sets;
      expect([first, second]).toMatchObject([{ loadKg: 42.5 }, { loadKg: 55 }]);
    });
  });

  it("switches to a different workout in progress, without a timer", async () => {
    const view = await runningRest();
    const squat = loadExercise("Squat", { restSec: 120 });
    const legs = storedWorkout("Leg day", [squat.id]);
    const other = sessionOf(legs, [squat], new Date(START));
    other.exercises[0].sets = [loadSet(80, 5, false)];

    await replaceAllData(view.importer, {
      ...view.data,
      exercises: [...view.data.exercises, squat],
      workouts: [...view.data.workouts, legs],
      workoutSessions: [other],
    });

    expect(
      await screen.findByRole("button", { name: "Mark exercise done, Squat" }),
    ).toBeTruthy();
    flushEffects();
    expect(startButton()).toBeTruthy();
    expect(bar().textContent).toContain("2:00");
    passTheEnd();
    expect(status().textContent).toBe("");
    expect(oscillators()).toEqual([]);
  });
});
