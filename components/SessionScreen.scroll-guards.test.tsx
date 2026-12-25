import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  benchDone,
  control,
  endScrollTest,
  expectCurrent,
  heading,
  isCurrent,
  renderScrollScreen,
  SAVE_FAILED,
  SCROLL_DATABASE,
  SESSIONS_STORE,
  settle,
  settleOn,
  spyOnScroll,
  startScrollTest,
} from "@/testing/sessionScrollScreen";
import { holdStore, putRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import { SAME_DAY, withEntry } from "@/testing/sessionFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-scroll-to-next-exercise: every action that must NOT move the
// screen or focus (criteria 3 and 10-14, and the Brief's edge cases).

beforeEach(startScrollTest);
afterEach(endScrollTest);

function silenceSaveLogs() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

describe("SessionScreen does not move on (session-scroll-to-next-exercise)", () => {
  it("criterion 3: checking sets 1 and 2 of Bench press neither scrolls nor moves focus", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const second = control("checkbox", "Done, set 2 of Bench press");

    await user.click(control("checkbox", "Done, set 1 of Bench press"));
    await user.click(second);
    await waitFor(async () =>
      expect((await stored()).exercises[0].sets[1].done).toBe(true),
    );
    await settle();

    expect(isCurrent("Bench press")).toBe(true);
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(second);
  });

  it("criterion 10: a failed write of Mark exercise done does not scroll and keeps focus on the button", async () => {
    silenceSaveLogs();
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    spyOnStore(SESSIONS_STORE, "put", () => true);
    const button = control("button", "Mark exercise done, Bench press");

    await user.click(button);

    await screen.findByText(SAVE_FAILED);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    vi.mocked(IDBObjectStore.prototype.put).mockRestore();
    expect((await stored()).exercises[0].done).toBe(false);
  });

  it("criterion 10: a failed write of the last Done check does not scroll and keeps focus on it", async () => {
    silenceSaveLogs();
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen((s) =>
      withEntry(s, 0, {
        sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i < 2 })),
      }),
    );
    spyOnStore(SESSIONS_STORE, "put", () => true);
    const last = control("checkbox", "Done, set 3 of Bench press");

    await user.click(last);

    await screen.findByText(SAVE_FAILED);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(last);
    vi.mocked(IDBObjectStore.prototype.put).mockRestore();
    expect((await stored()).exercises[0].done).toBe(false);
  });

  it("criterion 11: a failed draft save before Mark exercise done does not scroll", async () => {
    silenceSaveLogs();
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const firstLoad = control("textbox", "Load (kg) for set 1 of Bench press");
    await user.clear(firstLoad);
    await user.type(firstLoad, "120");
    spyOnStore(SESSIONS_STORE, "put", () => true);
    const button = control("button", "Mark exercise done, Bench press");

    await user.click(button);

    await screen.findByText(SAVE_FAILED);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    vi.mocked(IDBObjectStore.prototype.put).mockRestore();
    expect((await stored()).exercises[0].done).toBe(false);
  });

  it("a change refused because the session ended elsewhere does not scroll (edge case)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, session } = await renderScrollScreen();
    await putRawRecord(SCROLL_DATABASE, SESSIONS_STORE, {
      ...session,
      status: "finished",
      finishedAt: SAME_DAY.toISOString(),
    });

    await user.click(control("button", "Mark exercise done, Bench press"));

    await screen.findByText(
      "This workout was already finished or discarded in another window.",
    );
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("criterion 12: Mark exercise done on Running while Bench press is current stores it but does not scroll", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const button = control("button", "Mark exercise done, Running");

    await user.click(button);

    await waitFor(async () =>
      expect((await stored()).exercises[1].done).toBe(true),
    );
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    expect(isCurrent("Bench press")).toBe(true);
  });

  it("criterion 12: checking every set of Running while Bench press is current does not scroll", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const last = control("checkbox", "Done, set 2 of Running");

    await user.click(control("checkbox", "Done, set 1 of Running"));
    await user.click(last);

    await waitFor(async () =>
      expect((await stored()).exercises[1].done).toBe(true),
    );
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(last);
  });

  it("a set checked on an exercise already done, not current, does not scroll (edge case)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen((s) =>
      withEntry(s, 0, { done: true }),
    );
    await expectCurrent("Running");

    await user.click(control("checkbox", "Done, set 1 of Bench press"));

    await waitFor(async () =>
      expect((await stored()).exercises[0].sets[0].done).toBe(true),
    );
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it.each([
    [
      "Mark exercise not done on a done exercise",
      "button",
      "Mark exercise not done, Bench press",
      "Mark exercise done, Bench press",
    ],
    [
      "unchecking a set",
      "checkbox",
      "Done, set 1 of Bench press",
      "Done, set 1 of Bench press",
    ],
  ] as const)(
    "criterion 13: %s neither scrolls nor moves focus",
    async (_label, role, name, nameAfter) => {
      const { scrollIntoView, scrollTo } = spyOnScroll();
      const { user, stored } = await renderScrollScreen(benchDone);

      await user.click(control(role, name));

      await waitFor(async () =>
        expect((await stored()).exercises[0].done).toBe(false),
      );
      await screen.findByRole(role, { name: nameAfter });
      // The checkbox keeps its name; only the highlight shows the change.
      await settleOn("Bench press");
      expect(scrollIntoView).not.toHaveBeenCalled();
      expect(scrollTo).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(control(role, nameAfter));
    },
  );

  it("criterion 13: Add set neither scrolls nor moves focus", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const button = control("button", "Add set, Bench press");

    await user.click(button);

    await waitFor(async () =>
      expect((await stored()).exercises[0].sets).toHaveLength(4),
    );
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
  });

  it("criterion 13: Remove last set that leaves Bench press done moves the highlight but does not scroll", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { user, stored } = await renderScrollScreen((s) =>
      withEntry(s, 0, {
        sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i < 2 })),
      }),
    );
    const button = control("button", "Remove last set, Bench press");

    await user.click(button);

    await expectCurrent("Running");
    expect((await stored()).exercises[0].done).toBe(true);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
  });

  it("criterion 13: typing a value and leaving the field neither scrolls nor moves focus", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const reps = control("textbox", "Reps for set 1 of Bench press");
    await user.clear(reps);
    await user.type(reps, "8");

    await user.tab();
    const next = document.activeElement;

    await waitFor(async () =>
      expect((await stored()).exercises[0].sets[0]).toMatchObject({ reps: 8 }),
    );
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(next);
  });

  it("criterion 14: Bench press marked done by another window moves the highlight, not the screen or focus", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { db, session } = await renderScrollScreen();
    const focused = document.activeElement;

    await db.workoutSessions.put(benchDone(session));

    await expectCurrent("Running");
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(focused);
  });

  it("does not scroll when focus moved into a field before the result showed (assumption 5)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const hold = await holdStore(SCROLL_DATABASE, SESSIONS_STORE);
    await user.click(control("button", "Mark exercise done, Bench press"));
    const field = control("textbox", "Minutes for set 1 of Running");
    await user.click(field);

    await hold.release();

    await expectCurrent("Running");
    expect((await stored()).exercises[0].done).toBe(true);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field);
  });

  it("scrolls once for a double tap of Mark exercise done before the result shows (edge case)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();
    const hold = await holdStore(SCROLL_DATABASE, SESSIONS_STORE);
    const button = control("button", "Mark exercise done, Bench press");
    await user.click(button);
    await user.click(button);

    await hold.release();

    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );
    await settle();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("scrolls once, after the third, for three fast set checks (edge case)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();
    const hold = await holdStore(SCROLL_DATABASE, SESSIONS_STORE);
    for (const position of [1, 2, 3]) {
      await user.click(
        control("checkbox", `Done, set ${position} of Bench press`),
      );
    }

    await hold.release();

    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );
    await settle();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("does not scroll when a later queued uncheck makes the exercise not done again (edge case)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen((s) =>
      withEntry(s, 0, {
        sets: s.exercises[0].sets.map((set, i) => ({ ...set, done: i === 0 })),
      }),
    );
    const hold = await holdStore(SCROLL_DATABASE, SESSIONS_STORE);
    const first = control("checkbox", "Done, set 1 of Bench press");
    await user.click(control("button", "Mark exercise done, Bench press"));
    await user.click(first);

    await hold.release();

    await waitFor(async () =>
      expect((await stored()).exercises[0].sets[0].done).toBe(false),
    );
    await settle();
    expect((await stored()).exercises[0].done).toBe(false);
    // The screen can be behind both saves. Bench press is current before them
    // too, so wait for the unchecked set, which only the second save leaves.
    await waitFor(() => expect(first.checked).toBe(false));
    await settleOn("Bench press");
    expect(isCurrent("Bench press")).toBe(true);
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(first);
  });
});
