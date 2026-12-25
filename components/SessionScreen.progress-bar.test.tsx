import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  unreadableRecord,
  withEntry,
} from "@/testing/sessionFixtures";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-progress-bar criteria 2 to 9 and 11, against a real database.
const DATABASE_NAME = "storva-session-progress-bar-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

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
  // findByRole can resolve before the view's effects have run.
  await act(async () => {});
  return { db, user, session, ...view };
}

const benchSetsDone =
  (count: number) =>
  (s: InProgressSession): InProgressSession =>
    withEntry(s, 0, {
      sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i < count })),
    });

function bar(): HTMLElement {
  return screen.getByRole("progressbar", { name: "Workout progress" });
}

function expectBar(now: number, max: number, width: string): void {
  expect(bar().getAttribute("aria-valuenow")).toBe(String(now));
  expect(bar().getAttribute("aria-valuemax")).toBe(String(max));
  expect(bar().getAttribute("aria-valuetext")).toBe(
    `${now} of ${max} sets done`,
  );
  expect((bar().firstElementChild as HTMLElement).style.width).toBe(width);
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

function toggle(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("checkbox", { name });
}

describe("SessionScreen progress bar", () => {
  it("criterion 2: renders once on start with 0 of 5 and an empty fill", async () => {
    await renderScreen();

    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(bar().getAttribute("aria-valuemin")).toBe("0");
    expectBar(0, 5, "0%");
  });

  it("criterion 3: fills with each set and empties when it is toggled off", async () => {
    const { user } = await renderScreen();

    await user.click(toggle("Done, set 1 of Bench press"));
    await waitFor(() => expectBar(1, 5, "20%"));
    await user.click(toggle("Done, set 1 of Bench press"));
    await waitFor(() => expectBar(0, 5, "0%"));

    await user.click(toggle("Done, set 1 of Bench press"));
    await user.click(toggle("Done, set 2 of Bench press"));
    await user.click(toggle("Done, set 3 of Bench press"));
    await user.click(toggle("Done, set 1 of Running"));
    await user.click(toggle("Done, set 2 of Running"));
    await waitFor(() => expectBar(5, 5, "100%"));
  });

  it("criterion 4: Mark exercise done does not move the bar", async () => {
    const { user } = await renderScreen();

    await user.click(button("Mark exercise done, Bench press"));

    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Bench press" }).textContent,
      ).toContain("Done"),
    );
    expectBar(0, 5, "0%");
  });

  it("criterion 5: follows Add set and Remove last set", async () => {
    const { user } = await renderScreen(benchSetsDone(3));
    expectBar(3, 5, "60%");

    await user.click(button("Add set, Bench press"));
    await waitFor(() => expectBar(3, 6, "50%"));

    await user.click(button("Remove last set, Bench press"));
    await waitFor(() => expectBar(3, 5, "60%"));

    await user.click(button("Remove last set, Bench press"));
    await waitFor(() => expectBar(2, 4, "50%"));
  });

  it("criterion 5 (edge): adding a set at 100% drops the bar below 100%", async () => {
    const { user } = await renderScreen((s) =>
      withEntry(benchSetsDone(3)(s), 1, {
        sets: s.exercises[1].sets.map((set) => ({ ...set, done: true })),
      }),
    );
    expectBar(5, 5, "100%");

    await user.click(button("Add set, Bench press"));

    await waitFor(() => expectBar(5, 6, "83.3333%"));
  });

  it("criterion 6: keeps the previous value when the Done write fails", async () => {
    const { user } = await renderScreen();
    spyOnStore("workout_sessions", "put", () => true);

    await user.click(toggle("Done, set 1 of Bench press"));

    expect(
      (await screen.findByText("Couldn't save your last change. Try again."))
        .textContent,
    ).toBeTruthy();
    expectBar(0, 5, "0%");
  });

  it("criterion 7: shows a set marked done in another window", async () => {
    const { session } = await renderScreen();
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
    const changed = withEntry(session, 0, {
      sets: [
        { ...session.exercises[0].sets[0], done: true },
        ...session.exercises[0].sets.slice(1),
      ],
    });

    await otherWindow.workoutSessions.put(changed);

    await waitFor(() => expectBar(1, 5, "20%"));
  });

  describe("criterion 8: only with a session in progress", () => {
    it("is absent while loading", () => {
      render(withAppShell(<SessionScreen />, { db: databases.open() }));

      expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("is absent on No workout in progress.", async () => {
      render(withAppShell(<SessionScreen />, { db: databases.open() }));
      await screen.findByText("No workout in progress.");

      expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("is absent on the unreadable-session section", async () => {
      const db = databases.open();
      await addRawSessions(db, unreadableRecord());
      render(withAppShell(<SessionScreen />, { db }));
      await screen.findByText(/^storva can't read this workout in progress/);

      expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("is absent on the saved summary after Finish workout is confirmed", async () => {
      const { user } = await renderScreen(benchSetsDone(1));
      expect(screen.getByRole("progressbar")).toBeTruthy();

      await user.click(button("Finish workout"));
      await user.click(await screen.findByRole("button", { name: "Finish" }));
      await screen.findByText("Workout saved.");

      expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("is gone after Discard workout is confirmed", async () => {
      const { user } = await renderScreen();

      await user.click(button("Discard workout"));
      await user.click(await screen.findByRole("button", { name: "Discard" }));

      await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
    });
  });

  it("criterion 9: the band is the first child of the view, before the workout name heading", async () => {
    await renderScreen();
    const band = bar().parentElement as HTMLElement;
    const title = screen.getByRole("heading", { level: 1 });

    expect(band.parentElement).toBe(title.parentElement);
    expect(band.parentElement?.firstElementChild).toBe(band);
    expect(
      band.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  describe("criterion 11: scroll padding on the root element", () => {
    afterEach(() => {
      document.documentElement.style.removeProperty("scroll-padding-top");
    });

    it("is 32px while the session view is mounted and empty again after unmount", async () => {
      const { unmount } = await renderScreen();
      await waitFor(() =>
        expect(document.documentElement.style.scrollPaddingTop).toBe("32px"),
      );

      unmount();

      expect(document.documentElement.style.scrollPaddingTop).toBe("");
    });

    it("is removed after Finish workout is confirmed", async () => {
      const { user } = await renderScreen(benchSetsDone(1));

      await user.click(button("Finish workout"));
      await user.click(await screen.findByRole("button", { name: "Finish" }));
      await screen.findByText("Workout saved.");

      await waitFor(() =>
        expect(document.documentElement.style.scrollPaddingTop).toBe(""),
      );
    });

    it("is removed after Discard workout is confirmed", async () => {
      const { user } = await renderScreen();

      await user.click(button("Discard workout"));
      await user.click(await screen.findByRole("button", { name: "Discard" }));

      await waitFor(() =>
        expect(document.documentElement.style.scrollPaddingTop).toBe(""),
      );
    });

    it("is removed when the session ends in another window", async () => {
      const { session } = await renderScreen();
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      await otherWindow.workoutSessions.update(session.id, {
        status: "finished",
        finishedAt: SAME_DAY.toISOString(),
      });

      await screen.findByText("No workout in progress.");
      await waitFor(() =>
        expect(document.documentElement.style.scrollPaddingTop).toBe(""),
      );
    });

    it("is never set on No workout in progress.", async () => {
      render(withAppShell(<SessionScreen />, { db: databases.open() }));
      await screen.findByText("No workout in progress.");

      expect(document.documentElement.style.scrollPaddingTop).toBe("");
    });
  });
});
