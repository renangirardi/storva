import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { colors, sizing } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { shownField } from "@/testing/sessionFields";
import {
  DURATION_SET,
  LOAD,
  LOAD_SET,
  MINUTES,
  REPS,
  renderRow,
  SECONDS,
  textboxes,
} from "@/testing/sessionSetRowHarness";

// session-edit-sets-on-demand criteria 1 to 3 for one row.
// SessionSetValues.drafts.test.tsx covers criterion 4; the
// SessionScreen.on-demand*.test.tsx files cover the same rules with real saves.

describe("SessionSetValues read mode (criterion 1)", () => {
  it("shows a closed load row's stored value as text, with no textbox", () => {
    renderRow(LOAD_SET);

    expect(screen.getByText("Set 2")).toBeTruthy();
    expect(screen.getByText("12.5 kg x 8 reps")).toBeTruthy();
    expect(textboxes()).toEqual([]);
  });

  it("shows a closed duration row's stored value as m:ss, with no textbox", () => {
    renderRow(DURATION_SET);

    expect(screen.getByText("1:35")).toBeTruthy();
    expect(textboxes()).toEqual([]);
  });

  it("keeps the Done checkbox in a closed row", () => {
    renderRow(LOAD_SET);

    expect(
      screen.getByRole("checkbox", { name: "Done, set 2 of Bench press" }),
    ).toBeTruthy();
  });
});

describe("SessionSetValues pencil (criterion 2)", () => {
  it("is named Edit set 2 of Bench press and collapsed while closed", () => {
    const { pencil } = renderRow(LOAD_SET);

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(pencil.textContent).toBe("");
  });

  it("holds only the pencil icon, hidden from screen readers", () => {
    const { pencil } = renderRow(LOAD_SET);

    expect(pencil.children).toHaveLength(1);
    const icon = pencil.children[0];
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon.getAttribute("class")).toContain("lucide-pencil");
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it("is at least a 44 px touch target, in the text colour", () => {
    const { pencil } = renderRow(LOAD_SET);

    expect(sizing.touchTarget).toBeGreaterThanOrEqual(44);
    expect(parseFloat(pencil.style.minWidth)).toBe(sizing.touchTarget);
    expect(parseFloat(pencil.style.minHeight)).toBe(sizing.touchTarget);
    expect(pencil.style.color).toBe(toRgb(colors.text));
  });

  it("sits after the value and before Done; open fields sit between it and Done", async () => {
    const { user, pencil } = renderRow(LOAD_SET);
    await user.click(pencil);

    const order = [
      screen.getByText("12.5 kg x 8 reps"),
      pencil,
      shownField(LOAD),
      shownField(REPS),
      screen.getByRole("checkbox"),
    ];
    for (let i = 1; i < order.length; i += 1) {
      const relation = order[i - 1].compareDocumentPosition(order[i]);
      expect(relation & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

describe("SessionSetValues opening and closing (criterion 3)", () => {
  it("opens a load row, expanded, with focus on Load", async () => {
    const { user, pencil } = renderRow(LOAD_SET);

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(LOAD).value).toBe("12.5");
    expect(shownField(REPS).value).toBe("8");
    expect(document.activeElement).toBe(shownField(LOAD));
  });

  it("opens a duration row with focus on Minutes", async () => {
    const { user, pencil } = renderRow(DURATION_SET);

    await user.click(pencil);

    expect(shownField(SECONDS).value).toBe("35");
    expect(document.activeElement).toBe(shownField(MINUTES));
  });

  it("opens from the keyboard", async () => {
    const { user, pencil } = renderRow(LOAD_SET);
    pencil.focus();

    await user.keyboard("{Enter}");

    expect(document.activeElement).toBe(shownField(LOAD));
  });

  it("closes again on a second press, keeping focus on the pencil", async () => {
    const { user, pencil } = renderRow(LOAD_SET);
    await user.click(pencil);

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(textboxes()).toEqual([]);
    expect(screen.getByText("12.5 kg x 8 reps")).toBeTruthy();
    expect(document.activeElement).toBe(pencil);
  });

  it("moves focus to the pencil when the row closes with focus inside it", async () => {
    const { user, pencil } = renderRow(LOAD_SET);
    await user.click(pencil);
    expect(document.activeElement).toBe(shownField(LOAD));

    // A click that does not move focus, as assistive technology may send.
    fireEvent.click(pencil);

    expect(textboxes()).toEqual([]);
    expect(document.activeElement).toBe(pencil);
  });
});

describe("SessionSetValues accessibility (criterion 2)", () => {
  it("has no axe violations when closed", async () => {
    const { container } = renderRow(LOAD_SET);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no axe violations when open with an error", async () => {
    const { container } = renderRow(DURATION_SET, {
      errors: {
        "duration-set-b": { message: "Seconds…", parts: ["seconds"] },
      },
    });

    expect(await axe(container)).toHaveNoViolations();
  });
});
