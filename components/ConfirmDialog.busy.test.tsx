import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  RECORD_CALLERS,
  HISTORY_SECTION,
  dialog,
  inDialog,
  mount,
  type DialogCaller,
} from "@/testing/busyDialogCallers";
import { OTHER_CALLERS } from "@/testing/busyOtherCallers";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  activateAgain,
  expectAvailable,
  expectBusyWithFocus,
  expectUnavailable,
  pressEscape,
  twoFrames,
} from "@/testing/heldAction";
import { releaseHeldStores } from "@/testing/rawIndexedDb";
import ConfirmDialog from "./ConfirmDialog";

// Counting spies only: the deletes are the real ones, held at the store.
vi.mock("@/lib/db/deleteWorkout", { spy: true });
vi.mock("@/lib/db/deleteExercise", { spy: true });
vi.mock("@/lib/db/deleteHistoryEntry", { spy: true });
vi.mock("@/lib/db/deleteMuscleGroup", { spy: true });

// focus-on-unavailable-controls, criterion 4: the dialog while busy, through
// its real callers. The dialog ignores confirm while busy; the callers' refs
// stop a second call made before the next render.
// axe takes seconds when the whole suite shares the machine.
vi.setConfig({ testTimeout: 20000 });

const databases = testDatabaseFactory("storva-busy-dialog-test");

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await databases.dispose();
});

/** The dialog open, focus on `Cancel` and the action held from now on. */
async function opened({ render: renderCaller, confirmLabel }: DialogCaller) {
  const caller = await renderCaller(databases.open());
  await caller.user.click(caller.opener());
  await waitFor(() => expect(document.activeElement).toBe(inDialog("Cancel")));
  const { fail } = await caller.hold();
  const confirm = () => inDialog(confirmLabel);
  const cancel = () => inDialog("Cancel");
  return { ...caller, confirm, cancel, fail };
}

/** The dialog open, the confirm button pressed and the action held. */
async function held(dialogCaller: DialogCaller) {
  const caller = await opened(dialogCaller);
  await caller.user.click(caller.confirm());
  await twoFrames();
  return caller;
}

describe.each([...RECORD_CALLERS, ...OTHER_CALLERS])(
  "$caller: the dialog while busy",
  (caller) => {
    it("keeps focus on the pressed button, with both buttons aria-disabled", async () => {
      const { confirm, cancel } = await held(caller);

      expectBusyWithFocus(confirm());
      expectUnavailable(cancel());
    });

    it("runs the action once for two presses on confirm before React renders", async () => {
      const { confirm, action } = await opened(caller);
      const button = confirm();

      // One `act`, so nothing renders between the two native clicks.
      await act(async () => {
        button.click();
        expectAvailable(button);
        button.click();
      });

      expect(action).toHaveBeenCalledTimes(1);
    });

    it("does not run the action again for a click, Enter or Space on confirm", async () => {
      const { user, confirm, action } = await held(caller);
      expectBusyWithFocus(confirm());

      await activateAgain(user, confirm());

      expect(action).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(confirm());
    });

    it("stays open for a click, Enter or Space on Cancel, and for Escape", async () => {
      const { user, cancel, action } = await held(caller);
      expectUnavailable(cancel());
      cancel().focus();

      await activateAgain(user, cancel());
      pressEscape();
      await twoFrames();

      expectBusyWithFocus(cancel());
      expect(dialog()).toBeTruthy();
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("closes and focuses the button that opened it when the action fails", async () => {
      const { opener, confirm, fail } = await held(caller);
      expectBusyWithFocus(confirm());
      vi.spyOn(console, "error").mockImplementation(() => {});

      await fail();

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await twoFrames();
      expect(document.activeElement).toBe(opener());
      expectAvailable(opener());
      expect(screen.queryByRole("alert")?.textContent ?? null).toBe(
        caller.failure,
      );
    });
  },
);

describe("a history delete that is held", () => {
  it("is not changed by a click on Delete from history", async () => {
    const { opener, confirm, action, fail } = await held(HISTORY_SECTION);
    expectUnavailable(opener());

    // The modal makes this button inert in a browser, not in jsdom.
    fireEvent.click(opener());
    await act(async () => {});

    expectBusyWithFocus(confirm());
    expect(action).toHaveBeenCalledTimes(1);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await fail();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("alert").textContent).toBe(HISTORY_SECTION.failure);
  });
});

describe.each(
  RECORD_CALLERS.filter(({ caller }) => caller.includes("History")),
)("$caller: a busy dialog that the browser closes itself", (caller) => {
  it("leaves focus on the aria-disabled opener, which does not reopen it", async () => {
    const { user, opener, action, fail } = await held(caller);

    fireEvent(dialog(), new Event("close"));
    await twoFrames();

    expect(screen.queryByRole("dialog")).toBeNull();
    expectBusyWithFocus(opener());

    await user.click(opener());
    await twoFrames();

    expect(screen.queryByRole("dialog")).toBeNull();
    expectBusyWithFocus(opener());
    expect(action).toHaveBeenCalledTimes(1);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await fail();
    await waitFor(() => expectAvailable(opener()));
  });
});

describe("ConfirmDialog rendered busy, with no guard from a caller", () => {
  it("calls neither callback for a click, Enter, Space or Escape", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const user = mount(
      <ConfirmDialog
        open
        busy
        message="Delete it?"
        confirmLabel="Delete"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    for (const name of ["Delete", "Cancel"]) {
      inDialog(name).focus();
      await activateAgain(user, inDialog(name));
      expectBusyWithFocus(inDialog(name));
    }
    pressEscape();

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe.each(["danger", "primary"] as const)(
  "ConfirmDialog with a %s confirm button (criterion 6)",
  (tone) => {
    const ui = (busy: boolean) => (
      <ConfirmDialog
        open
        busy={busy}
        confirmTone={tone}
        message="Delete it?"
        confirmLabel="Delete"
        onConfirm={() => {}}
        onCancel={() => {}}
      />
    );
    const styles = () =>
      ["Delete", "Cancel"].map((name) => inDialog(name).getAttribute("style"));

    it("passes axe and keeps the same inline styles while busy", async () => {
      const { container, rerender } = render(ui(false));
      const available = styles();

      rerender(ui(true));

      expectUnavailable(inDialog("Delete"));
      expectUnavailable(inDialog("Cancel"));
      expect(styles()).toEqual(available);
      expect(await axe(container)).toHaveNoViolations();
    });
  },
);
