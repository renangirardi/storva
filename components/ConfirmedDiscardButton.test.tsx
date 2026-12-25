import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { expectLeadingActionIcon, expectNoIcon } from "@/testing/actionIcon";
import ConfirmedDiscardButton from "./ConfirmedDiscardButton";

const FAILED = "Couldn't discard the workout. Try again.";

afterEach(() => {
  vi.restoreAllMocks();
});

function renderButton(
  discard: () => Promise<boolean> = async () => true,
  accessibleName?: string,
) {
  const discardSpy = vi.fn(discard);
  const onDiscarded = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <ConfirmedDiscardButton
      confirmation="Really discard?"
      discard={discardSpy}
      onDiscarded={onDiscarded}
      accessibleName={accessibleName}
    />,
  );
  return { user, discard: discardSpy, onDiscarded, ...view };
}

function trigger() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: /^Discard workout/,
  });
}

function confirmButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Discard" });
}

describe("ConfirmedDiscardButton", () => {
  it("is named by its visible label, or by a name that starts with it", () => {
    const { unmount } = renderButton();
    expect(
      screen.getByRole("button", { name: "Discard workout" }),
    ).toBeTruthy();
    unmount();

    renderButton(undefined, "Discard workout that can't be read");
    const named = screen.getByRole("button", {
      name: "Discard workout that can't be read",
    });
    expect(named.textContent).toBe("Discard workout");
  });

  it("asks first, with the given text and focus on Cancel", async () => {
    const { user, discard } = renderButton();

    await user.click(trigger());

    expect(screen.getByRole("dialog").textContent).toContain("Really discard?");
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancel" }),
    );
    expect(discard).not.toHaveBeenCalled();
  });

  it("does nothing on Cancel and returns focus", async () => {
    const { user, discard, onDiscarded } = renderButton();
    await user.click(trigger());

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(discard).not.toHaveBeenCalled();
    expect(onDiscarded).not.toHaveBeenCalled();
  });

  it("discards, closes and reports it on Discard", async () => {
    const { user, discard, onDiscarded } = renderButton();
    await user.click(trigger());

    await user.click(confirmButton());

    await waitFor(() => expect(onDiscarded).toHaveBeenCalledTimes(1));
    expect(discard).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("closes without reporting when there was nothing left to discard", async () => {
    const { user, onDiscarded } = renderButton(async () => false);
    await user.click(trigger());

    await user.click(confirmButton());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onDiscarded).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is busy until the discard is done, and discards once for a double tap", async () => {
    let finish: (discarded: boolean) => void = () => {};
    const { user, discard, onDiscarded } = renderButton(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await user.click(trigger());
    const confirm = confirmButton();

    // Both taps before React can render the disabled button.
    act(() => {
      confirm.click();
      confirm.click();
    });

    expect(discard).toHaveBeenCalledTimes(1);
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await act(async () => finish(true));
    expect(onDiscarded).toHaveBeenCalledTimes(1);
  });

  it.each([
    [Object.assign(new Error("secret"), { name: "QuotaError" }), "QuotaError"],
    ["not an error", "Error"],
  ])(
    "says so and logs the name only when %s is thrown",
    async (error, name) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const { user, onDiscarded } = renderButton(() => Promise.reject(error));
      await user.click(trigger());

      await user.click(confirmButton());

      expect((await screen.findByRole("alert")).textContent).toBe(FAILED);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(onDiscarded).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(consoleError.mock.calls[0][0]))).toMatchObject({
        level: "error",
        message: "Discarding a workout session failed",
        context: { errorName: name },
      });
    },
  );

  it("drops the failure after a later good discard", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let failing = true;
    const { user, onDiscarded } = renderButton(async () => {
      if (failing) {
        throw new Error("x");
      }
      return true;
    });
    await user.click(trigger());
    await user.click(confirmButton());
    await screen.findByText(FAILED);
    failing = false;

    await user.click(trigger());
    await user.click(confirmButton());

    await waitFor(() => expect(onDiscarded).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText(FAILED)).toBeNull());
  });

  it("stays open on Escape while busy", async () => {
    const { user } = renderButton(() => new Promise(() => {}));
    await user.click(trigger());
    await user.click(confirmButton());

    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );

    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("has no detectable accessibility violations closed, open or failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, container } = renderButton(() => Promise.reject(new Error()));
    expect(await axe(container)).toHaveNoViolations();

    await user.click(trigger());
    expect(await axe(container)).toHaveNoViolations();

    await user.click(confirmButton());
    await screen.findByText(FAILED);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("ConfirmedDiscardButton icons (ui-icons-actions-lists criteria 2 and 3)", () => {
  it("puts the discard icon first in Discard workout, keeping its text and name", () => {
    renderButton();

    const button = screen.getByRole("button", { name: "Discard workout" });
    expectLeadingActionIcon(button, "lucide-x");
    expect(button.textContent).toBe("Discard workout");
  });

  it("keeps the accessibleName override with the icon in place", () => {
    renderButton(undefined, "Discard workout that can't be read");

    const button = screen.getByRole("button", {
      name: "Discard workout that can't be read",
    });
    expectLeadingActionIcon(button, "lucide-x");
    expect(button.textContent).toBe("Discard workout");
  });

  it("puts the discard icon first in the dialog's Discard and none in Cancel", async () => {
    const { user } = renderButton();

    await user.click(trigger());

    expectLeadingActionIcon(confirmButton(), "lucide-x");
    expect(confirmButton().textContent).toBe("Discard");
    expectNoIcon(screen.getByRole("button", { name: "Cancel" }));
  });

  it("keeps the dialog's Discard icon while the discard is in progress (edge case: busy)", async () => {
    let finish: (value: boolean) => void = () => {};
    const { user } = renderButton(
      () => new Promise<boolean>((resolve) => (finish = resolve)),
    );
    await user.click(trigger());

    await user.click(confirmButton());

    expect(confirmButton().getAttribute("aria-disabled")).toBe("true");
    expectLeadingActionIcon(confirmButton(), "lucide-x");
    await act(async () => finish(true));
  });
});
