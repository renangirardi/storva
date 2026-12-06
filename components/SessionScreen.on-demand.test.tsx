import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { withEntry } from "@/testing/sessionFixtures";
import { openField, shownField } from "@/testing/sessionFields";
import {
  control,
  endScrollTest,
  region,
  renderScrollScreen,
  spyOnScroll,
  startScrollTest,
} from "@/testing/sessionScrollScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-edit-sets-on-demand on the real screen, with real saves: read
// mode, the pencil, opening and closing, and the other controls (criteria
// 1, 2, 3 and 5). SessionScreen.on-demand-drafts.test.tsx covers criterion 4.

beforeEach(startScrollTest);
afterEach(endScrollTest);

const SET_FIELD = /^(Load \(kg\)|Reps|Minutes|Seconds) for set/;

function setTextboxes(): HTMLElement[] {
  return screen.queryAllByRole("textbox", { name: SET_FIELD });
}

function pencil(name: string): HTMLElement {
  return screen.getByRole("button", { name: `Edit ${name}` });
}

function isOpen(name: string): boolean {
  return pencil(name).getAttribute("aria-expanded") === "true";
}

describe("SessionScreen sets on demand (session-edit-sets-on-demand)", () => {
  it("criterion 1: Push day shows every set's value as text, with no set textbox", async () => {
    await renderScrollScreen();

    expect(setTextboxes()).toEqual([]);
    const bench = within(region("Bench press"));
    expect(bench.getAllByText("10 kg x 10 reps")).toHaveLength(3);
    const running = within(region("Running"));
    expect(running.getAllByText("30:00")).toHaveLength(2);
    expect(running.getByText("Set 2")).toBeTruthy();
  });

  it("criterion 1: the rest field stays shown in every section", async () => {
    await renderScrollScreen();

    expect(shownField("Rest (seconds) for Bench press").value).toBe("90");
    expect(shownField("Rest (seconds) for Running")).toBeTruthy();
  });

  it("criterion 2: each set has one collapsed pencil, named for its set", async () => {
    await renderScrollScreen();

    const pencils = screen.getAllByRole("button", { name: /^Edit set/ });
    expect(pencils.map((p) => p.getAttribute("aria-label"))).toEqual([
      "Edit set 1 of Bench press",
      "Edit set 2 of Bench press",
      "Edit set 3 of Bench press",
      "Edit set 1 of Running",
      "Edit set 2 of Running",
    ]);
    for (const button of pencils) {
      expect(button.getAttribute("aria-expanded")).toBe("false");
    }
  });

  it("criterion 2: has no axe violations with every row closed", async () => {
    const { container } = await renderScrollScreen();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("criterion 2: has no axe violations with a load row and a duration row open", async () => {
    const { container, user } = await renderScrollScreen();
    await user.click(pencil("set 2 of Bench press"));
    await user.click(pencil("set 1 of Running"));

    expect(await axe(container)).toHaveNoViolations();
  });

  it("criterion 3: the pencil of set 2 shows its fields and focuses Load", async () => {
    const { user } = await renderScrollScreen();

    await user.click(pencil("set 2 of Bench press"));

    const load = shownField("Load (kg) for set 2 of Bench press");
    expect(document.activeElement).toBe(load);
    expect(load.value).toBe("10");
    expect(shownField("Reps for set 2 of Bench press").value).toBe("10");
    expect(screen.queryByRole("textbox", { name: /set 1 of/ })).toBeNull();
  });

  it("criterion 3: a duration row opens with focus on Minutes", async () => {
    const { user } = await renderScrollScreen();

    await user.click(pencil("set 2 of Running"));

    expect(document.activeElement).toBe(
      shownField("Minutes for set 2 of Running"),
    );
    expect(shownField("Seconds for set 2 of Running").value).toBe("0");
  });

  it("criterion 3: a second press hides the fields, shows the value and keeps focus", async () => {
    const { user } = await renderScrollScreen();
    const button = pencil("set 2 of Bench press");
    await user.click(button);

    await user.click(button);

    expect(setTextboxes()).toEqual([]);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("criterion 3: sets 1 and 3 of Bench press and set 1 of Running stay open together", async () => {
    const { user } = await renderScrollScreen();
    const names = ["set 1 of Bench press", "set 3 of Bench press"];
    names.push("set 1 of Running");

    for (const name of names) {
      await user.click(pencil(name));
    }

    expect(names.map(isOpen)).toEqual([true, true, true]);
    expect(isOpen("set 2 of Bench press")).toBe(false);
    expect(shownField("Reps for set 3 of Bench press")).toBeTruthy();
  });

  it("criterion 5: checking Done in a closed row stores it and leaves the row closed", async () => {
    const { user, stored } = await renderScrollScreen();

    await user.click(control("checkbox", "Done, set 1 of Bench press"));

    await waitFor(async () =>
      expect((await stored()).exercises[0].sets[0].done).toBe(true),
    );
    expect(isOpen("set 1 of Bench press")).toBe(false);
  });

  it("criterion 5: Add set adds a closed row with copied values, keeping open rows open", async () => {
    const { user, stored } = await renderScrollScreen();
    await user.click(pencil("set 3 of Bench press"));

    await user.click(control("button", "Add set, Bench press"));

    const added = await screen.findByRole("button", {
      name: "Edit set 4 of Bench press",
    });
    expect(added.getAttribute("aria-expanded")).toBe("false");
    expect(isOpen("set 3 of Bench press")).toBe(true);
    const bench = within(region("Bench press"));
    expect(bench.getAllByText("10 kg x 10 reps")).toHaveLength(4);
    expect((await stored()).exercises[0].sets).toHaveLength(4);
  });

  it("criterion 5: Remove last set on an open row with a draft removes both and keeps focus", async () => {
    const { user, stored } = await renderScrollScreen();
    const reps = openField("Reps for set 3 of Bench press");
    await user.clear(reps);
    await user.type(reps, "x");
    const button = control("button", "Remove last set, Bench press");

    await user.click(button);

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Edit set 3 of Bench press" }),
      ).toBeNull(),
    );
    expect(document.activeElement).toBe(button);
    expect(screen.queryByText("Reps must be a whole number.")).toBeNull();
    expect((await stored()).exercises[0].sets).toHaveLength(2);
  });

  it("criterion 5: Mark exercise done stores it with every row closed", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(async () =>
      expect((await stored()).exercises[0].done).toBe(true),
    );
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(isOpen("set 1 of Bench press")).toBe(false);
  });

  it("criterion 5: no pencil is disabled, inert or taken out of the tab order", async () => {
    await renderScrollScreen();

    for (const button of screen.getAllByRole("button", { name: /^Edit/ })) {
      expect(button.hasAttribute("disabled")).toBe(false);
      expect(button.hasAttribute("aria-disabled")).toBe(false);
      expect(button.closest("[inert]")).toBeNull();
      expect(button.hasAttribute("tabindex")).toBe(false);
    }
  });

  it("criterion 5: a dimmed section's values inherit textMuted while its pencil keeps text", async () => {
    const { user } = await renderScrollScreen();
    await user.click(control("checkbox", "Done, set 1 of Running"));
    const running = region("Running");
    expect(running.getAttribute("aria-current")).toBeNull();

    const value = within(running).getAllByText("30:00")[0];
    expect(value.style.color).toBe("");
    expect(running.style.color).toBe(toRgb(colors.textMuted));
    expect(pencil("set 1 of Running").style.color).toBe(toRgb(colors.text));
  });

  it("updates read values from another window and keeps open rows open (edge case)", async () => {
    const { user, db, session } = await renderScrollScreen();
    await user.click(pencil("set 1 of Bench press"));
    const [first, ...rest] = session.exercises[0].sets;
    const sets = [{ ...first, loadKg: 20, reps: 5 }, ...rest];

    await db.workoutSessions.put(withEntry(session, 0, { sets }));

    const bench = within(region("Bench press"));
    await waitFor(() =>
      expect(bench.getAllByText("10 kg x 10 reps")).toHaveLength(2),
    );
    expect(isOpen("set 1 of Bench press")).toBe(true);
    expect(shownField("Load (kg) for set 1 of Bench press").value).toBe("20");
    expect(isOpen("set 2 of Bench press")).toBe(false);
  });
});
