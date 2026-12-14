import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import SessionSetRow from "@/components/SessionSetRow";
import type { SessionFieldDraft } from "@/lib/domain/parseSessionField";
import type { SessionSet } from "@/lib/domain/workoutSession";
import { colors, sizing, spacing } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { shownField } from "@/testing/sessionFields";

// session-set-row-icons criteria 1 to 4 for one row: the Done icon checkbox,
// its place on the value line and the off and on looks of both controls.

const SET: SessionSet = {
  id: "set-a",
  kind: "load",
  loadKg: 12.5,
  reps: 8,
  done: false,
};
const DONE_SET: SessionSet = { ...SET, done: true };
const DONE_NAME = "Done, set 2 of Bench press";
const EDIT_NAME = "Edit set 2 of Bench press";

/** The colours a control's style sets; cssText differs in how jsdom writes `border`. */
function look(control: HTMLElement) {
  const { backgroundColor, borderColor, color } = control.style;
  return { backgroundColor, borderColor, color };
}

function renderRow(
  set: SessionSet = SET,
  drafts: Record<string, SessionFieldDraft> = {},
) {
  const onDoneChange = vi.fn();
  const user = userEvent.setup();
  const element = (current: SessionSet) => (
    <ol>
      <SessionSetRow
        exerciseId="ex-1"
        exerciseName="Bench press"
        set={current}
        position={2}
        fieldId={(key) => `f-${key}`}
        drafts={drafts}
        errors={{}}
        onFieldInput={vi.fn()}
        onFieldBlur={vi.fn()}
        onDoneChange={onDoneChange}
      />
    </ol>
  );
  const view = render(element(set));
  return {
    user,
    onDoneChange,
    row: screen.getByRole("listitem"),
    done: screen.getByRole<HTMLInputElement>("checkbox", { name: DONE_NAME }),
    pencil: screen.getByRole("button", { name: EDIT_NAME }),
    check: () => screen.getByRole("listitem").querySelector("svg.lucide-check"),
    rerender: (next: SessionSet) => view.rerender(element(next)),
  };
}

describe("SessionSetDone checkbox (criterion 1)", () => {
  it("is one native checkbox named Done, set 2 of Bench press, unchecked for an undone set", () => {
    const { row, done } = renderRow();

    expect(within(row).getAllByRole("checkbox")).toHaveLength(1);
    expect(done).toBeInstanceOf(HTMLInputElement);
    expect(done.type).toBe("checkbox");
    expect(done.checked).toBe(false);
  });

  it("is checked for a done set", () => {
    const { done } = renderRow(DONE_SET);

    expect(done.checked).toBe(true);
  });

  it("shows no text Done and has no label", () => {
    const { row, done } = renderRow();

    expect(within(row).queryAllByText("Done")).toEqual([]);
    expect(row.querySelector("label")).toBeNull();
    expect(done.labels).toHaveLength(0);
  });

  it("draws one hidden lucide-check icon after the checkbox", () => {
    const { row, done } = renderRow();

    const icons = row.querySelectorAll("svg.lucide-check");
    expect(icons).toHaveLength(1);
    expect(icons[0].getAttribute("aria-hidden")).toBe("true");
    expect(
      done.compareDocumentPosition(icons[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("reports done when the checkbox is clicked", async () => {
    const { user, done, onDoneChange } = renderRow();

    await user.click(done);

    expect(onDoneChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("reports done when Space is pressed on the focused checkbox", async () => {
    const { user, done, onDoneChange } = renderRow();
    done.focus();

    await user.keyboard(" ");

    expect(onDoneChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("reports not done when a done set's checkbox is clicked", async () => {
    const { user, done, onDoneChange } = renderRow(DONE_SET);

    await user.click(done);

    expect(onDoneChange).toHaveBeenCalledExactlyOnceWith(false);
  });
});

describe("SessionSetDone layout (criterion 2)", () => {
  it("orders Set 2, the value, the pencil, then Done", () => {
    const { row, pencil, done } = renderRow();

    const order = [
      screen.getByText("Set 2"),
      screen.getByText("12.5 kg x 8 reps"),
      pencil,
      done,
    ];
    for (let i = 1; i < order.length; i += 1) {
      expect(
        order[i - 1].compareDocumentPosition(order[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(row.contains(done)).toBe(true);
  });

  it("puts the value, pencil and checkbox in one centred flex line", () => {
    const { pencil, done } = renderRow();

    const line = screen.getByText("12.5 kg x 8 reps").parentElement;
    expect(pencil.parentElement).toBe(line);
    expect(done.parentElement).toBe(line);
    expect(line?.style.display).toBe("flex");
    expect(line?.style.alignItems).toBe("center");
  });

  it("puts an open row's first field after Done", async () => {
    const { user, pencil, done } = renderRow();

    await user.click(pencil);

    expect(
      done.compareDocumentPosition(
        shownField("Load (kg) for set 2 of Bench press"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("overlays the check with the margins that assume a spacing.sm flex gap", () => {
    const { check } = renderRow();

    const icon = check() as SVGElement;
    const line = screen.getByText("12.5 kg x 8 reps").parentElement;
    expect(parseFloat(line?.style.gap ?? "")).toBe(spacing.sm);
    expect(parseFloat(icon.style.marginInlineStart)).toBe(
      -(spacing.sm + (sizing.touchTarget + sizing.icon) / 2),
    );
    expect(parseFloat(icon.style.marginInlineEnd)).toBe(
      (sizing.touchTarget - sizing.icon) / 2,
    );
    expect(icon.style.pointerEvents).toBe("none");
  });
});

describe("SessionSetDone off and on looks (criterion 3)", () => {
  it("shows both controls off: transparent, a 1 px borderStrong outline, text-coloured icons", () => {
    const { pencil, done, check } = renderRow();

    for (const control of [pencil, done]) {
      expect(control.style.backgroundColor).toBe("transparent");
      expect(control.style.borderWidth).toBe("1px");
      expect(control.style.borderStyle).toBe("solid");
      expect(control.style.borderColor).toBe(toRgb(colors.borderStrong));
    }
    expect(pencil.querySelector("svg")?.getAttribute("stroke")).toBe(
      colors.text,
    );
    expect(check()?.getAttribute("stroke")).toBe(colors.text);
  });

  it("shows Edit on, a solid text fill with a background icon, while its row is open", async () => {
    const { user, pencil } = renderRow();

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(pencil.style.backgroundColor).toBe(toRgb(colors.text));
    expect(pencil.style.borderColor).toBe(toRgb(colors.text));
    expect(pencil.querySelector("svg")?.getAttribute("stroke")).toBe(
      colors.background,
    );
  });

  it("restores the Edit off look when the row is closed again", async () => {
    const { user, pencil } = renderRow();
    const off = look(pencil);
    await user.click(pencil);

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(look(pencil)).toEqual(off);
  });

  it("shows the Edit on look for a row held open by an invalid draft", () => {
    const { pencil } = renderRow(SET, { "reps-set-a": { text: "x" } });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(pencil.style.backgroundColor).toBe(toRgb(colors.text));
  });

  it("shows Done on, a solid success fill with a background icon, for a done set", () => {
    const { done, check } = renderRow(DONE_SET);

    expect(done.style.backgroundColor).toBe(toRgb(colors.success));
    expect(done.style.borderColor).toBe(toRgb(colors.success));
    expect(check()?.getAttribute("stroke")).toBe(colors.background);
  });

  it("restores the Done off look when the set is undone", () => {
    const off = renderRow();
    const offLook = look(off.done);
    off.rerender(DONE_SET);
    expect(look(off.done)).not.toEqual(offLook);

    off.rerender(SET);

    expect(look(off.done)).toEqual(offLook);
    expect(off.check()?.getAttribute("stroke")).toBe(colors.text);
  });

  it("keeps each control's own colour when a done row is open", async () => {
    const { user, pencil, done } = renderRow(DONE_SET);

    await user.click(pencil);

    expect(pencil.style.backgroundColor).toBe(toRgb(colors.text));
    expect(done.style.backgroundColor).toBe(toRgb(colors.success));
  });
});

describe("SessionSetDone accessibility (criterion 4)", () => {
  it("makes the checkbox and the pencil at least 48 px square", () => {
    const { pencil, done } = renderRow();

    expect(sizing.touchTarget).toBe(48);
    for (const control of [pencil, done]) {
      expect(parseFloat(control.style.minWidth)).toBeGreaterThanOrEqual(48);
      expect(parseFloat(control.style.minHeight)).toBeGreaterThanOrEqual(48);
    }
  });

  it("draws the checkbox without its native tick", () => {
    const { done } = renderRow();

    expect(done.style.appearance).toBe("none");
  });

  it("never switches the focus ring off, in either state", async () => {
    const { user, pencil, done } = renderRow(DONE_SET);
    await user.click(pencil);

    for (const control of [pencil, done]) {
      expect(control.style.outline).toBe("");
      expect(control.style.outlineStyle).toBe("");
      expect(control.style.outlineWidth).toBe("");
    }
  });

  it("keeps aria-expanded on the pencil, with no aria-pressed anywhere", async () => {
    const { user, row, pencil } = renderRow(DONE_SET);
    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(row.querySelectorAll("[aria-pressed]")).toHaveLength(0);
  });

  it("leaves the checkbox's state to its native checked: no role or aria-checked", () => {
    const { done } = renderRow(DONE_SET);

    expect(done.hasAttribute("role")).toBe(false);
    expect(done.hasAttribute("aria-checked")).toBe(false);
    expect(done.hasAttribute("aria-pressed")).toBe(false);
  });
});

describe("SessionSetDone behaviour unchanged (criterion 5)", () => {
  it("gives neither the checkbox nor the pencil disabled, aria-disabled, inert or tabindex", () => {
    const { pencil, done } = renderRow(DONE_SET);

    for (const control of [pencil, done]) {
      for (const attr of ["disabled", "aria-disabled", "inert", "tabindex"]) {
        expect(control.hasAttribute(attr)).toBe(false);
      }
    }
  });
});
