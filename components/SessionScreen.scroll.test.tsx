import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { InProgressSession } from "@/lib/domain/workoutSession";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  benchDone,
  control,
  endScrollTest,
  expectCurrent,
  finishButton,
  heading,
  isCurrent,
  region,
  renderScrollScreen,
  SESSIONS_STORE,
  spyOnScroll,
  startScrollTest,
  stubReducedMotion,
} from "@/testing/sessionScrollScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-scroll-to-next-exercise: finishing the current exercise moves the
// screen and focus on (criteria 1, 2, 4 to 9, 15 and 16, with the edge cases
// "Reduced-motion setting changed mid-session" and Finish then Enter).
// SessionScreen.scroll-none.test.tsx covers the actions that must not scroll.

beforeEach(startScrollTest);
afterEach(endScrollTest);

const SMOOTH_START = { block: "start", behavior: "smooth" };
const SMOOTH_NEAREST = { block: "nearest", behavior: "smooth" };

/** Push day's accessible names once Bench press is done (criterion 9). */
const NAMES: Record<string, string[]> = {
  region: ["Bench press", "Running"],
  button: [
    "Add set, Bench press",
    "Remove last set, Bench press",
    "Mark exercise not done, Bench press",
    "Add set, Running",
    "Remove last set, Running",
    "Mark exercise done, Running",
    "Finish workout",
    "Discard workout",
  ],
  checkbox: [1, 2, 3]
    .map((n) => `Done, set ${n} of Bench press`)
    .concat([1, 2].map((n) => `Done, set ${n} of Running`)),
  textbox: [
    "Rest (seconds) for Bench press",
    ...[1, 2, 3].flatMap((n) => [
      `Load (kg) for set ${n} of Bench press`,
      `Reps for set ${n} of Bench press`,
    ]),
    "Rest (seconds) for Running",
    ...[1, 2].flatMap((n) => [
      `Minutes for set ${n} of Running`,
      `Seconds for set ${n} of Running`,
    ]),
  ],
};

async function checkAll(
  user: Awaited<ReturnType<typeof renderScrollScreen>>["user"],
  exercise: string,
  count: number,
) {
  for (let position = 1; position <= count; position += 1) {
    await user.click(
      control("checkbox", `Done, set ${position} of ${exercise}`),
    );
  }
}

describe("SessionScreen moves on to the next exercise (session-scroll-to-next-exercise)", () => {
  it("criterion 1: Mark exercise done scrolls the Running region into view once, smoothly", async () => {
    stubReducedMotion(() => false);
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView).toHaveBeenCalledWith(SMOOTH_START);
    expect(scrollIntoView.mock.contexts[0]).toBe(region("Running"));
  });

  it("criterion 2: checking the last undone set of the current exercise scrolls to Running and focuses its heading", async () => {
    stubReducedMotion(() => false);
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();

    await checkAll(user, "Bench press", 2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    await user.click(control("checkbox", "Done, set 3 of Bench press"));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView).toHaveBeenCalledWith(SMOOTH_START);
    expect(scrollIntoView.mock.contexts[0]).toBe(region("Running"));
    expect(document.activeElement).toBe(heading("Running"));
  });

  it.each([
    ["Mark exercise done", "button"],
    ["the last Done check", "checkbox"],
  ])(
    "criterion 4: %s scrolls only once the record and the highlight show Bench press done",
    async (_trigger, kind) => {
      const { scrollIntoView } = spyOnScroll();
      const { db, session, user } = await renderScrollScreen();
      const seen: Promise<boolean | undefined>[] = [];
      const highlighted: boolean[] = [];
      scrollIntoView.mockImplementation(() => {
        highlighted.push(isCurrent("Running"));
        seen.push(
          db.workoutSessions
            .get(session.id)
            .then((record) => record?.exercises[0].done),
        );
      });

      if (kind === "button") {
        await user.click(control("button", "Mark exercise done, Bench press"));
      } else {
        await checkAll(user, "Bench press", 3);
      }

      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
      expect(highlighted).toEqual([true]);
      expect(await Promise.all(seen)).toEqual([true]);
    },
  );

  it("criterion 5: the target is the first entry not done, skipping a done second exercise", async () => {
    const { scrollIntoView } = spyOnScroll();
    const runningDone = (s: Parameters<typeof benchDone>[0]) => ({
      ...s,
      exercises: s.exercises.with(1, { ...s.exercises[1], done: true }),
    });
    const { user } = await renderScrollScreen(runningDone, { three: true });

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(isCurrent("Overhead press")).toBe(true);
    expect(document.activeElement).toBe(heading("Overhead press"));
    expect(document.activeElement).not.toBe(heading("Running"));
  });

  it("criterion 6: Mark exercise done on the last exercise scrolls to Finish workout and focuses it, without the dialog", async () => {
    stubReducedMotion(() => false);
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen(benchDone);

    await user.click(control("button", "Mark exercise done, Running"));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView).toHaveBeenCalledWith(SMOOTH_NEAREST);
    expect(scrollIntoView.mock.contexts[0]).toBe(finishButton());
    expect(document.activeElement).toBe(finishButton());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("criterion 6: checking the last undone set of the last exercise does the same", async () => {
    stubReducedMotion(() => false);
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen(benchDone);

    await checkAll(user, "Running", 2);

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView).toHaveBeenCalledWith(SMOOTH_NEAREST);
    expect(document.activeElement).toBe(finishButton());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Enter on the focused Finish workout only opens the finish dialog (edge case)", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen(benchDone);
    await user.click(control("button", "Mark exercise done, Running"));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));

    await user.keyboard("{Enter}");

    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect((await stored()).status).toBe("in-progress");
  });

  it.each([
    [
      "criterion 1's press",
      "Bench press",
      (s: InProgressSession) => s,
      "start",
    ],
    ["criterion 6's press", "Running", benchDone, "nearest"],
  ])(
    "criterion 7: with reduced motion requested, %s scrolls instantly",
    async (_case, exercise, change, block) => {
      stubReducedMotion(() => true);
      const { scrollIntoView } = spyOnScroll();
      const { user } = await renderScrollScreen(change);

      await user.click(control("button", `Mark exercise done, ${exercise}`));

      await waitFor(() =>
        expect(scrollIntoView).toHaveBeenCalledWith({
          block,
          behavior: "auto",
        }),
      );
    },
  );

  it("criterion 7: with reduced motion requested, criterion 2's last Done check scrolls instantly", async () => {
    stubReducedMotion(() => true);
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();

    await checkAll(user, "Bench press", 3);

    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: "start",
        behavior: "auto",
      }),
    );
  });

  it("criterion 7: without window.matchMedia the scroll is instant", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();
    expect(window.matchMedia).toBeUndefined();

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: "start",
        behavior: "auto",
      }),
    );
  });

  it("uses a reduced-motion setting changed mid-session for the next scroll (edge case)", async () => {
    let reduce = false;
    stubReducedMotion(() => reduce);
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();
    await user.click(control("button", "Mark exercise done, Bench press"));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));

    reduce = true;
    await user.click(control("button", "Mark exercise done, Running"));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(2));
    expect(scrollIntoView.mock.calls.map(([options]) => options)).toEqual([
      SMOOTH_START,
      { block: "nearest", behavior: "auto" },
    ]);
  });

  it("criterion 8: focus moves to the Running h2 without a second scroll", async () => {
    const { scrollIntoView } = spyOnScroll();
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    const { user } = await renderScrollScreen();

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );
    expect(heading("Running").tabIndex).toBe(-1);
    const onHeading = focus.mock.contexts.indexOf(heading("Running"));
    expect(onHeading).toBeGreaterThanOrEqual(0);
    expect(focus.mock.calls[onHeading]).toEqual([{ preventScroll: true }]);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("criterion 9: section headings are focusable by script only, and every accessible name is unchanged", async () => {
    const { user } = await renderScrollScreen();
    await user.click(control("button", "Mark exercise done, Bench press"));
    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );

    for (const name of ["Bench press", "Running"]) {
      expect(heading(name).getAttribute("tabindex")).toBe("-1");
      expect(heading(name).id).toBe(
        region(name).getAttribute("aria-labelledby"),
      );
    }
    const tabStops = [...document.querySelectorAll("[tabindex]")].filter(
      (element) => Number(element.getAttribute("tabindex")) >= 0,
    );
    expect(tabStops).toEqual([]);
    // Each name finds exactly one element and the counts match: the set of
    // names is the same as before this feature.
    for (const [role, names] of Object.entries(NAMES)) {
      for (const name of names) {
        expect(screen.getByRole(role, { name })).toBeTruthy();
      }
      expect(screen.getAllByRole(role)).toHaveLength(names.length);
    }
  });

  it("criterion 15: Mark exercise done stores exactly one write with the same keys", async () => {
    spyOnScroll();
    const { user, session, stored } = await renderScrollScreen();
    const puts = spyOnStore(SESSIONS_STORE, "put");

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );
    expect(puts.calls).toBe(1);
    const record = await stored();
    expect(Object.keys(record).sort()).toEqual(Object.keys(session).sort());
    expect(record.exercises[0]).toEqual({
      ...session.exercises[0],
      done: true,
    });
    expect(record.exercises[1]).toEqual(session.exercises[1]);
  });

  it("criterion 16: the screen has no axe violations after the scroll", async () => {
    const { user, container } = await renderScrollScreen();
    await user.click(control("button", "Mark exercise done, Bench press"));
    await expectCurrent("Running");
    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
