import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { wrapTextStyle } from "@/styles/controls";
import BackupDamageDialog, {
  type BackupDamageDialogProps,
} from "./BackupDamageDialog";

const SECTIONS = [
  {
    heading: "Left out of the backup:",
    lines: [`Exercises (1): ${"a".repeat(60)}`],
  },
];

function renderDialog(sections: BackupDamageDialogProps["sections"]) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <BackupDamageDialog
      sections={sections}
      onConfirm={onConfirm}
      onCancel={onCancel}
      returnFocusRef={createRef()}
    />,
  );
  return { onConfirm, onCancel, user: userEvent.setup() };
}

describe("BackupDamageDialog", () => {
  it("is closed while there is nothing to ask", () => {
    renderDialog(null);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("answers with the button tapped", async () => {
    const { user, onConfirm, onCancel } = renderDialog(SECTIONS);

    await user.click(
      screen.getByRole("button", { name: "Export without them" }),
    );
    expect([onConfirm.mock.calls.length, onCancel.mock.calls.length]).toEqual([
      1, 0,
    ]);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect([onConfirm.mock.calls.length, onCancel.mock.calls.length]).toEqual([
      1, 1,
    ]);
  });

  it("lets a long name wrap", () => {
    renderDialog(SECTIONS);

    const block = within(screen.getByRole("dialog")).getByRole("list")
      .parentElement as HTMLElement;

    expect(wrapTextStyle).toHaveProperty("overflowWrap");
    expect(block.style.overflowWrap).toBe(wrapTextStyle.overflowWrap);
  });
});
