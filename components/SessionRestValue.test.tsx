import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { revealAndFocus } from "@/lib/platform/revealField";
import { iconButtonStyle } from "@/styles/controls";
import { sizing } from "@/styles/tokens";
import { shownField } from "@/testing/sessionFields";
import { renderRest, REST, REST_KEY } from "@/testing/sessionRestHarness";

// session-edit-rest-on-demand criteria 1 to 3 for one exercise's rest.
// SessionScreen.rest-on-demand*.test.tsx cover the same rules with real saves.

const RANGE = "Rest must be from 0 to 1800 seconds.";

function restBoxes(): HTMLElement[] {
  return screen.queryAllByRole("textbox");
}

describe("SessionRestValue read mode (criterion 1)", () => {
  it.each([
    [90, "Rest 90s"],
    [0, "Rest 0s"],
    [1800, "Rest 1800s"],
  ])("shows a rest of %d as %j, with no textbox", (restSec, text) => {
    renderRest({ restSec });

    expect(screen.getByText(text)).toBeTruthy();
    expect(restBoxes()).toEqual([]);
  });
});

describe("SessionRestValue pencil (criterion 1)", () => {
  it("is named Edit rest for Bench press and collapsed while closed", () => {
    const { pencil } = renderRest();

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(pencil.textContent).toBe("");
  });

  it("holds only the pencil icon, hidden from screen readers", () => {
    const { pencil } = renderRest();

    expect(pencil.children).toHaveLength(1);
    const icon = pencil.children[0];
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon.getAttribute("class")).toContain("lucide-pencil");
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it("is at least 44 px square, with the shared icon button style", () => {
    const { pencil } = renderRest();

    expect(sizing.touchTarget).toBeGreaterThanOrEqual(44);
    expect(parseFloat(pencil.style.minWidth)).toBe(sizing.touchTarget);
    expect(parseFloat(pencil.style.minHeight)).toBe(sizing.touchTarget);
    expect(pencil.style.borderStyle).toBe(String(iconButtonStyle.border));
  });

  it("sits after Rest 90s and before the open field", async () => {
    const { user, pencil } = renderRest();
    await user.click(pencil);

    const text = screen.getByText("Rest 90s");
    const field = shownField(REST);
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(text.compareDocumentPosition(pencil) & follows).toBeTruthy();
    expect(pencil.compareDocumentPosition(field) & follows).toBeTruthy();
  });

  it("has no detectable accessibility violations, closed or open", async () => {
    const { container, user, pencil } = renderRest();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(pencil);

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("SessionRestValue opening and closing (criterion 2)", () => {
  it("opens on the stored value and focuses the field", async () => {
    const { user, pencil } = renderRest();

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(REST).value).toBe("90");
    expect(document.activeElement).toBe(shownField(REST));
  });

  it("closes on a second press with no draft, keeping focus on the pencil", async () => {
    const { user, pencil } = renderRest();
    await user.click(pencil);

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(restBoxes()).toEqual([]);
    expect(screen.getByText("Rest 90s")).toBeTruthy();
    expect(document.activeElement).toBe(pencil);
  });

  it("keeps the field as before: label, numeric input mode, id, typing and leaving", async () => {
    const { user, pencil, onFieldInput, onFieldBlur } = renderRest();
    await user.click(pencil);
    const field = shownField(REST);

    await user.type(field, "5");
    await user.tab();

    expect(field.id).toBe(`f-${REST_KEY}`);
    expect(field.inputMode).toBe("numeric");
    expect(onFieldInput).toHaveBeenLastCalledWith({
      kind: "rest",
      exerciseId: "ex-1",
      text: "905",
    });
    expect(onFieldBlur).toHaveBeenCalledWith(REST_KEY);
  });

  it("opens from the keyboard", async () => {
    const { user, pencil } = renderRest();
    pencil.focus();

    await user.keyboard("{Enter}");

    expect(document.activeElement).toBe(shownField(REST));
  });

  it("moves focus to the pencil when the field closes with focus inside it", async () => {
    const { user, pencil } = renderRest();
    await user.click(pencil);
    expect(document.activeElement).toBe(shownField(REST));

    // A click that does not move focus, as assistive technology may send.
    fireEvent.click(pencil);

    expect(restBoxes()).toEqual([]);
    expect(document.activeElement).toBe(pencil);
  });
});

describe("SessionRestValue drafts and errors (criterion 3)", () => {
  it("is shown open while it has a draft", () => {
    const { pencil } = renderRest({ drafts: { [REST_KEY]: { text: "12x" } } });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(REST).value).toBe("12x");
  });

  it("is shown open while it has an error, with the message described", () => {
    const { pencil } = renderRest({
      drafts: { [REST_KEY]: { text: "1801" } },
      errors: { [REST_KEY]: { message: RANGE } },
    });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    const field = shownField(REST);
    expect(screen.getByRole("alert").textContent).toBe(RANGE);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toBe(`f-${REST_KEY}-error`);
  });

  it("closes when its draft goes, if it was never chosen open", () => {
    const { pencil, update } = renderRest({
      drafts: { [REST_KEY]: { text: "120" } },
    });

    update({ restSec: 120 });

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Rest 120s")).toBeTruthy();
  });

  it("ignores another exercise's rest draft", () => {
    const { pencil } = renderRest({ drafts: { "rest-ex-2": { text: "x" } } });

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
  });

  it("on a pencil press with an error, stays open and focuses the field", async () => {
    const { user, pencil, onFieldBlur } = renderRest({
      drafts: { [REST_KEY]: { text: "-1" } },
      errors: { [REST_KEY]: { message: RANGE } },
    });

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(shownField(REST));
    expect(shownField(REST).value).toBe("-1");
    expect(onFieldBlur).not.toHaveBeenCalled();
  });

  it("on a pencil press with a valid draft, saves it, then closes once it is stored", async () => {
    const { user, pencil, onFieldBlur, update } = renderRest({
      drafts: { [REST_KEY]: { text: "120" } },
    });

    await user.click(pencil);

    expect(onFieldBlur).toHaveBeenCalledTimes(1);
    expect(onFieldBlur.mock.calls[0][0]).toBe(REST_KEY);
    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    update({ restSec: 120 });
    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Rest 120s")).toBeTruthy();
    expect(document.activeElement).toBe(pencil);
  });

  it("stays open while its draft remains after a pencil press (a failed save)", async () => {
    const { user, pencil, update } = renderRest({
      drafts: { [REST_KEY]: { text: "120" } },
    });
    await user.click(pencil);

    update({ drafts: { [REST_KEY]: { text: "120" } } });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(REST).value).toBe("120");
  });

  it("opens and focuses the field when another control asks to reveal it", () => {
    const { pencil } = renderRest();

    act(() => revealAndFocus(`f-${REST_KEY}`));

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(shownField(REST));
  });

  it("ignores a reveal request for another exercise's rest", () => {
    const { pencil } = renderRest();

    act(() => revealAndFocus("f-rest-ex-2"));

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
  });

  it("arrives open after a remount with its draft kept (edge case)", async () => {
    const drafts = { [REST_KEY]: { text: "120" } };
    const first = renderRest();
    await first.user.click(first.pencil);
    first.unmount();

    const { pencil } = renderRest({ drafts });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(REST).value).toBe("120");
  });
});
