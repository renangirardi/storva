import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdStore, spyOnStore } from "@/testing/rawIndexedDb";
import { openField, shownField } from "@/testing/sessionFields";
import {
  control,
  endScrollTest,
  expectCurrent,
  heading,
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

// session-edit-sets-on-demand criterion 4 on the real screen, with real
// saves: no draft or error is ever hidden, plus the scroll rules that a
// pencil must not disturb (criterion 5).

beforeEach(startScrollTest);
afterEach(endScrollTest);

const REPS = "Reps for set 1 of Bench press";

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

describe("SessionScreen drafts on demand (session-edit-sets-on-demand)", () => {
  it("criterion 4: invalid text holds its row open after leaving it, with its error", async () => {
    const { user } = await renderScrollScreen();
    const reps = openField(REPS);
    await user.clear(reps);
    await user.type(reps, "x");

    await user.tab();

    expect(isOpen("set 1 of Bench press")).toBe(true);
    expect(within(region("Bench press")).getByRole("alert")).toBeTruthy();
  });

  it("criterion 4: the pencil of a row with an error keeps it open and focuses the error", async () => {
    const { user } = await renderScrollScreen();
    const reps = openField(REPS);
    await user.clear(reps);
    await user.type(reps, "x");
    await user.tab();

    await user.click(pencil("set 1 of Bench press"));

    expect(isOpen("set 1 of Bench press")).toBe(true);
    expect(document.activeElement).toBe(shownField(REPS));
    expect(shownField(REPS).value).toBe("x");
  });

  it("criterion 4: the pencil with a valid draft saves it, then closes on the stored value", async () => {
    const { user, stored } = await renderScrollScreen();
    const reps = openField(REPS);
    await user.clear(reps);
    await user.type(reps, "8");

    await user.click(pencil("set 1 of Bench press"));

    await waitFor(() => expect(isOpen("set 1 of Bench press")).toBe(false));
    expect(screen.getByText("10 kg x 8 reps")).toBeTruthy();
    expect((await stored()).exercises[0].sets[0]).toMatchObject({ reps: 8 });
    expect(document.activeElement).toBe(pencil("set 1 of Bench press"));
  });

  it("criterion 4: a failed save keeps the row open with the save-failed alert", async () => {
    silenceSaveLogs();
    const { user, stored } = await renderScrollScreen();
    spyOnStore(SESSIONS_STORE, "put", () => true);
    const reps = openField(REPS);
    await user.clear(reps);
    await user.type(reps, "8");

    await user.click(pencil("set 1 of Bench press"));

    expect(await screen.findByText(SAVE_FAILED)).toBeTruthy();
    expect(isOpen("set 1 of Bench press")).toBe(true);
    expect(shownField(REPS).value).toBe("8");
    expect((await stored()).exercises[0].sets[0]).toMatchObject({ reps: 10 });
  });

  it("criterion 4: Finish workout focuses the invalid field of a row", async () => {
    const { user } = await renderScrollScreen();
    const reps = openField("Reps for set 2 of Bench press");
    await user.clear(reps);
    await user.type(reps, "0");
    await user.click(control("checkbox", "Done, set 1 of Bench press"));

    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        shownField("Reps for set 2 of Bench press"),
      ),
    );
    expect(isOpen("set 2 of Bench press")).toBe(true);
  });

  it("criterion 5: Mark exercise done with a row open still scrolls to and focuses Running", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user } = await renderScrollScreen();
    await user.click(pencil("set 1 of Bench press"));

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(isOpen("set 1 of Bench press")).toBe(true);
  });

  it("criterion 5: pressing a pencil never scrolls", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { user } = await renderScrollScreen();

    await user.click(pencil("set 1 of Bench press"));
    await user.click(pencil("set 1 of Bench press"));

    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("criterion 5: opening a row before Mark exercise done's result shows prevents the scroll", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();
    const hold = await holdStore(SCROLL_DATABASE, SESSIONS_STORE);
    await user.click(control("button", "Mark exercise done, Bench press"));
    await user.click(pencil("set 1 of Running"));

    await hold.release();

    await expectCurrent("Running");
    expect((await stored()).exercises[0].done).toBe(true);
    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      shownField("Minutes for set 1 of Running"),
    );
  });

  it("Tab from Reps goes to that row's Done and leaves the row open (edge case)", async () => {
    const { user } = await renderScrollScreen();
    await user.click(pencil("set 1 of Bench press"));

    await user.tab();
    await user.tab();

    expect(document.activeElement).toBe(
      control("checkbox", "Done, set 1 of Bench press"),
    );
    expect(isOpen("set 1 of Bench press")).toBe(true);
  });
});
