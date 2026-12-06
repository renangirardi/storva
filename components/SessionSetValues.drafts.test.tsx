import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { revealAndFocus } from "@/lib/platform/revealField";
import { shownField } from "@/testing/sessionFields";
import {
  DURATION_SET,
  LOAD_SET,
  REPS,
  renderRow,
  SECONDS,
} from "@/testing/sessionSetRowHarness";

// session-edit-sets-on-demand criterion 4 for one row: a draft or an error
// holds it open, and a reveal request opens it.

describe("SessionSetValues drafts and errors (criterion 4)", () => {
  it("is shown open while a field has a draft", () => {
    const { pencil } = renderRow(LOAD_SET, {
      drafts: { "reps-set-a": { text: "1x" } },
    });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(REPS).value).toBe("1x");
  });

  it("is shown open while a field has an error", () => {
    const { pencil } = renderRow(DURATION_SET, {
      errors: {
        "duration-set-b": { message: "Seconds must be from 0 to 59." },
      },
    });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe(
      "Seconds must be from 0 to 59.",
    );
  });

  it("closes when the draft goes, if it was never chosen open", () => {
    const { pencil, update } = renderRow(LOAD_SET, {
      drafts: { "reps-set-a": { text: "9" } },
    });

    update({});

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
  });

  it("stays open after its draft goes once focus has been inside it", async () => {
    const { user, pencil, update } = renderRow(LOAD_SET, {
      drafts: { "reps-set-a": { text: "9" } },
    });
    await user.click(shownField(REPS));

    update({});

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
  });

  it("on a pencil press with an error, stays open and focuses the error", async () => {
    const { user, pencil, onFieldBlur } = renderRow(LOAD_SET, {
      drafts: { "load-set-a": { text: "12" }, "reps-set-a": { text: "x" } },
      errors: { "reps-set-a": { message: "Reps must be a whole number." } },
    });

    await user.click(pencil);

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(shownField(REPS));
    expect(onFieldBlur).not.toHaveBeenCalled();
  });

  it("on a pencil press with a duration error, focuses the part it names", async () => {
    const { user, pencil } = renderRow(DURATION_SET, {
      errors: {
        "duration-set-b": {
          message: "Seconds must be from 0 to 59.",
          parts: ["seconds"],
        },
      },
    });

    await user.click(pencil);

    expect(document.activeElement).toBe(shownField(SECONDS));
  });

  it("on a pencil press with a valid draft, saves it, then closes once it is stored", async () => {
    const { user, pencil, onFieldBlur, update } = renderRow(LOAD_SET, {
      drafts: { "reps-set-a": { text: "9" } },
    });

    await user.click(pencil);

    expect(onFieldBlur).toHaveBeenCalledTimes(1);
    expect(onFieldBlur.mock.calls[0][0]).toBe("reps-set-a");
    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    update({});
    expect(pencil.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(pencil);
  });

  it("stays open while its draft remains after a pencil press (a failed save)", async () => {
    const { user, pencil, update } = renderRow(LOAD_SET, {
      drafts: { "reps-set-a": { text: "9" } },
    });
    await user.click(pencil);

    update({ drafts: { "reps-set-a": { text: "9" } } });

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(shownField(REPS).value).toBe("9");
  });

  it("opens and focuses a field another control asks to reveal", () => {
    const { pencil } = renderRow(LOAD_SET);

    act(() => revealAndFocus("f-reps-set-a"));

    expect(pencil.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(shownField(REPS));
  });

  it("reveals the duration part asked for", () => {
    renderRow(DURATION_SET);

    act(() => revealAndFocus("f-duration-set-b-seconds"));

    expect(document.activeElement).toBe(shownField(SECONDS));
  });

  it("ignores a reveal request for another row's field", () => {
    const { pencil } = renderRow(LOAD_SET);

    act(() => revealAndFocus("f-reps-set-z"));

    expect(pencil.getAttribute("aria-expanded")).toBe("false");
  });
});
