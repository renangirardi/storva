import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdStore, spyOnStore } from "@/testing/rawIndexedDb";
import { openField, shownField } from "@/testing/sessionFields";
import { withEntry } from "@/testing/sessionFixtures";
import {
  control,
  endScrollTest,
  expectCurrent,
  region,
  renderScrollScreen,
  SAVE_FAILED,
  SCROLL_DATABASE,
  SESSIONS_STORE,
  settle,
  spyOnScroll,
  startScrollTest,
} from "@/testing/sessionScrollScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-edit-rest-on-demand criterion 3 on the real screen, with real
// saves: no rest draft or error is ever hidden, plus the scroll rule a rest
// pencil must not disturb (criterion 5).

beforeEach(startScrollTest);
afterEach(endScrollTest);

const REST = "Rest (seconds) for Bench press";
const BENCH_REST = "rest for Bench press";

function pencil(name: string): HTMLElement {
  return screen.getByRole("button", { name: `Edit ${name}` });
}

function isOpen(name: string): boolean {
  return pencil(name).getAttribute("aria-expanded") === "true";
}

function silenceSaveLogs() {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

async function typeRest(
  user: Awaited<ReturnType<typeof renderScrollScreen>>["user"],
  text: string,
) {
  const rest = openField(REST);
  await user.clear(rest);
  await user.type(rest, text);
  return rest;
}

describe("SessionScreen rest drafts on demand (session-edit-rest-on-demand)", () => {
  it("criterion 3: invalid rest holds it open after leaving it, with its error", async () => {
    const { user } = await renderScrollScreen();
    await typeRest(user, "-1");

    await user.tab();

    expect(isOpen(BENCH_REST)).toBe(true);
    expect(shownField(REST).value).toBe("-1");
    expect(within(region("Bench press")).getByRole("alert")).toBeTruthy();
  });

  it("criterion 3: the pencil with an error keeps the rest open and focuses it", async () => {
    const { user } = await renderScrollScreen();
    await typeRest(user, "abc");
    await user.tab();

    await user.click(pencil(BENCH_REST));

    expect(isOpen(BENCH_REST)).toBe(true);
    expect(document.activeElement).toBe(shownField(REST));
    expect(shownField(REST).value).toBe("abc");
  });

  it("criterion 3: the pencil with a valid draft saves it, then closes on Rest 120s", async () => {
    const { user, stored } = await renderScrollScreen();
    await typeRest(user, "120");

    await user.click(pencil(BENCH_REST));

    await waitFor(() => expect(isOpen(BENCH_REST)).toBe(false));
    expect(within(region("Bench press")).getByText("Rest 120s")).toBeTruthy();
    expect((await stored()).exercises[0].restSec).toBe(120);
    expect(document.activeElement).toBe(pencil(BENCH_REST));
  });

  it("criterion 3: a failed save keeps the rest open with the save-failed alert", async () => {
    silenceSaveLogs();
    const { user, stored } = await renderScrollScreen();
    spyOnStore(SESSIONS_STORE, "put", () => true);
    await typeRest(user, "120");

    await user.click(pencil(BENCH_REST));

    expect(await screen.findByText(SAVE_FAILED)).toBeTruthy();
    expect(isOpen(BENCH_REST)).toBe(true);
    expect(shownField(REST).value).toBe("120");
    expect((await stored()).exercises[0].restSec).toBe(90);
  });

  it("criterion 3: Finish workout focuses an invalid rest", async () => {
    const { user } = await renderScrollScreen();
    await typeRest(user, "1801");
    await user.click(control("checkbox", "Done, set 1 of Bench press"));

    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    await waitFor(() => expect(document.activeElement).toBe(shownField(REST)));
    expect(isOpen(BENCH_REST)).toBe(true);
  });

  it("criterion 5: opening a rest before Mark exercise done's result shows prevents the scroll", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const hold = await holdStore(SCROLL_DATABASE, SESSIONS_STORE);
    await user.click(control("button", "Mark exercise done, Bench press"));
    await user.click(pencil("rest for Running"));

    await hold.release();

    await expectCurrent("Running");
    expect((await stored()).exercises[0].done).toBe(true);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      shownField("Rest (seconds) for Running"),
    );
  });

  it("criterion 5: Mark exercise done with the rest open still scrolls to and focuses Running", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();
    await user.click(pencil(BENCH_REST));

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(isOpen(BENCH_REST)).toBe(true);
  });

  it("keeps a rest draft open while another window changes a stored rest (edge case)", async () => {
    const { user, db, session } = await renderScrollScreen();
    await typeRest(user, "120");

    await db.workoutSessions.put(withEntry(session, 1, { restSec: 33 }));

    await waitFor(() =>
      expect(within(region("Running")).getByText("Rest 33s")).toBeTruthy(),
    );
    expect(isOpen(BENCH_REST)).toBe(true);
    expect(shownField(REST).value).toBe("120");
  });
});
