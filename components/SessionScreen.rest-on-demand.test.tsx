import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { openField, shownField } from "@/testing/sessionFields";
import { withEntry } from "@/testing/sessionFixtures";
import {
  benchDone,
  control,
  endScrollTest,
  heading,
  region,
  renderScrollScreen,
  settle,
  spyOnScroll,
  startScrollTest,
} from "@/testing/sessionScrollScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// session-edit-rest-on-demand on the real screen, with real saves: read
// mode, the pencil, opening and closing, and the other controls (criteria
// 1, 2 and 5). SessionScreen.rest-on-demand-drafts.test.tsx covers
// criterion 3; SessionRestValue.test.tsx the component on its own.

beforeEach(startScrollTest);
afterEach(endScrollTest);

const REST = "Rest (seconds) for Bench press";

function pencil(name: string): HTMLElement {
  return screen.getByRole("button", { name: `Edit ${name}` });
}

function isOpen(name: string): boolean {
  return pencil(name).getAttribute("aria-expanded") === "true";
}

function restBoxes(): HTMLElement[] {
  return screen.queryAllByRole("textbox", { name: /^Rest \(seconds\)/ });
}

describe("SessionScreen rest on demand (session-edit-rest-on-demand)", () => {
  it("criterion 1: each section shows its rest as text, with no rest textbox", async () => {
    await renderScrollScreen();

    expect(restBoxes()).toEqual([]);
    expect(within(region("Bench press")).getByText("Rest 90s")).toBeTruthy();
    expect(within(region("Running")).getByText("Rest 60s")).toBeTruthy();
  });

  it("criterion 1: each section has one collapsed rest pencil, named for its exercise", async () => {
    await renderScrollScreen();

    const pencils = screen.getAllByRole("button", { name: /^Edit rest/ });
    expect(pencils.map((p) => p.getAttribute("aria-label"))).toEqual([
      "Edit rest for Bench press",
      "Edit rest for Running",
    ]);
    for (const p of pencils) {
      expect(p.getAttribute("aria-expanded")).toBe("false");
    }
  });

  it("criterion 1: the rest pencil is styled exactly like a set pencil", async () => {
    await renderScrollScreen();

    expect(pencil("rest for Bench press").style.cssText).toBe(
      pencil("set 1 of Bench press").style.cssText,
    );
  });

  it("criterion 1: DOM order is progress, Rest 90s, pencil, field, then the sets", async () => {
    const { user } = await renderScrollScreen();
    await user.click(pencil("rest for Bench press"));
    const bench = within(region("Bench press"));

    const order = [
      bench.getByText("0 of 3 sets done"),
      bench.getByText("Rest 90s"),
      pencil("rest for Bench press"),
      shownField(REST),
      pencil("set 1 of Bench press"),
    ];
    for (let i = 1; i < order.length; i += 1) {
      expect(
        order[i - 1].compareDocumentPosition(order[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("criterion 1: has no axe violations with every rest closed", async () => {
    const { container } = await renderScrollScreen();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("criterion 1: has no axe violations with a rest and a set row open together", async () => {
    const { container, user } = await renderScrollScreen();
    await user.click(pencil("rest for Bench press"));
    await user.click(pencil("set 2 of Bench press"));

    expect(await axe(container)).toHaveNoViolations();
  });

  it("criterion 2: opens on 90 with focus, and closes again keeping focus on the pencil", async () => {
    const { user } = await renderScrollScreen();
    const button = pencil("rest for Bench press");

    await user.click(button);
    expect(shownField(REST).value).toBe("90");
    expect(document.activeElement).toBe(shownField(REST));

    await user.click(button);
    expect(restBoxes()).toEqual([]);
    expect(within(region("Bench press")).getByText("Rest 90s")).toBeTruthy();
    expect(document.activeElement).toBe(button);
  });

  it("criterion 2: rest and set rows open and close independently", async () => {
    const { user } = await renderScrollScreen();
    await user.click(pencil("rest for Bench press"));
    await user.click(pencil("set 1 of Bench press"));
    await user.click(pencil("rest for Running"));

    expect(isOpen("rest for Bench press")).toBe(true);
    expect(isOpen("set 1 of Bench press")).toBe(true);
    expect(isOpen("rest for Running")).toBe(true);

    await user.click(pencil("rest for Bench press"));

    expect(isOpen("rest for Bench press")).toBe(false);
    expect(isOpen("set 1 of Bench press")).toBe(true);
    expect(isOpen("rest for Running")).toBe(true);
  });

  it("Tab goes rest pencil, rest field, then the first set row (edge case)", async () => {
    const { user } = await renderScrollScreen();
    await user.click(pencil("rest for Bench press"));
    pencil("rest for Bench press").focus();

    await user.tab();
    expect(document.activeElement).toBe(shownField(REST));
    await user.tab();
    expect(document.activeElement).toBe(pencil("set 1 of Bench press"));
  });

  it("criterion 2: a valid rest typed and left is stored and read back", async () => {
    const { user, stored } = await renderScrollScreen();
    const rest = openField(REST);
    await user.clear(rest);
    await user.type(rest, "120");

    await user.tab();

    await waitFor(async () =>
      expect((await stored()).exercises[0].restSec).toBe(120),
    );
    await user.click(pencil("rest for Bench press"));
    expect(within(region("Bench press")).getByText("Rest 120s")).toBeTruthy();
  });

  it("criterion 5: a section marked done still shows its rest and an enabled pencil that works", async () => {
    const { user } = await renderScrollScreen(benchDone);
    const button = pencil("rest for Bench press");

    expect(within(region("Bench press")).getByText("Rest 90s")).toBeTruthy();
    expect(button.hasAttribute("disabled")).toBe(false);
    await user.click(button);
    expect(document.activeElement).toBe(shownField(REST));
  });

  it("criterion 5: Mark exercise done with every rest closed stores it and scrolls once", async () => {
    const { scrollIntoView } = spyOnScroll();
    const { user, stored } = await renderScrollScreen();

    await user.click(control("button", "Mark exercise done, Bench press"));

    await waitFor(async () =>
      expect((await stored()).exercises[0].done).toBe(true),
    );
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Running")),
    );
    expect(isOpen("rest for Bench press")).toBe(false);
  });

  it("criterion 5: pressing the rest pencil never scrolls", async () => {
    const { scrollIntoView, scrollTo } = spyOnScroll();
    const { user } = await renderScrollScreen();

    await user.click(pencil("rest for Bench press"));
    await user.click(pencil("rest for Bench press"));

    await settle();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("criterion 5: no rest pencil is disabled, inert or taken out of the tab order", async () => {
    await renderScrollScreen();

    for (const button of screen.getAllByRole("button", {
      name: /^Edit rest/,
    })) {
      expect(button.hasAttribute("disabled")).toBe(false);
      expect(button.hasAttribute("aria-disabled")).toBe(false);
      expect(button.closest("[inert]")).toBeNull();
      expect(button.hasAttribute("tabindex")).toBe(false);
    }
  });

  it("a dimmed section's rest inherits textMuted while its pencil keeps text (edge case)", async () => {
    const { user } = await renderScrollScreen();
    await user.click(control("checkbox", "Done, set 1 of Running"));
    const running = region("Running");
    expect(running.getAttribute("aria-current")).toBeNull();

    expect(within(running).getByText("Rest 60s").style.color).toBe("");
    expect(running.style.color).toBe(toRgb(colors.textMuted));
    expect(pencil("rest for Running").style.color).toBe(toRgb(colors.text));
    expect(pencil("rest for Running").style.cssText).toBe(
      pencil("rest for Bench press").style.cssText,
    );
  });

  it("updates the rest text from another window and keeps an open rest open (edge case)", async () => {
    const { user, db, session } = await renderScrollScreen();
    await user.click(pencil("rest for Running"));

    await db.workoutSessions.put(
      withEntry(withEntry(session, 0, { restSec: 45 }), 1, { restSec: 33 }),
    );

    const bench = within(region("Bench press"));
    await waitFor(() => expect(bench.getByText("Rest 45s")).toBeTruthy());
    expect(isOpen("rest for Running")).toBe(true);
    expect(shownField("Rest (seconds) for Running").value).toBe("33");
    expect(isOpen("rest for Bench press")).toBe(false);
  });
});
