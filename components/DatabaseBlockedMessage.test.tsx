import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { CLOSED_TEXT } from "@/testing/browserClose";
import DatabaseBlockedMessage, {
  type DatabaseBlockReason,
} from "./DatabaseBlockedMessage";

function renderMessage(reason: DatabaseBlockReason) {
  const onCheckAgain = vi.fn();
  const onReload = vi.fn();
  const view = render(
    <DatabaseBlockedMessage
      reason={reason}
      onCheckAgain={onCheckAgain}
      onReload={onReload}
    />,
  );
  return { ...view, onCheckAgain, onReload };
}

describe("DatabaseBlockedMessage", () => {
  describe("database newer than the code (criterion 18)", () => {
    it("shows the newer-version message as an alert", () => {
      renderMessage({ status: "newer-version" });

      expect(screen.getByRole("alert").textContent).toBe(
        "Your data was saved by a newer version of storva. Connect to the internet and reopen storva to update.",
      );
    });

    it("offers only Check again, with no wipe or downgrade action", () => {
      renderMessage({ status: "newer-version" });

      expect(
        screen.getAllByRole("button").map((button) => button.textContent),
      ).toEqual(["Check again"]);
    });

    it("retries opening the database when Check again is tapped", async () => {
      const { onCheckAgain, onReload } = renderMessage({
        status: "newer-version",
      });

      await userEvent.click(
        screen.getByRole("button", { name: "Check again" }),
      );

      expect(onCheckAgain).toHaveBeenCalledTimes(1);
      expect(onReload).not.toHaveBeenCalled();
    });
  });

  describe("any other open failure (criterion 19)", () => {
    it("shows the failure message with the error name", () => {
      renderMessage({ status: "failed", errorName: "QuotaExceededError" });

      const alert = screen.getByRole("alert");

      expect(alert.textContent).toContain(
        "storva can't open its storage on this device.",
      );
      expect(alert.textContent).toContain("Error: QuotaExceededError");
    });

    it("offers no action", () => {
      renderMessage({ status: "failed", errorName: "UnknownError" });

      expect(screen.queryByRole("button")).toBeNull();
    });
  });

  describe("database upgraded in another window (criterion 20)", () => {
    it("shows the updated-elsewhere message", () => {
      renderMessage({ status: "updated-elsewhere" });

      expect(screen.getByRole("alert").textContent).toBe(
        "storva was updated in another window. Reload to continue.",
      );
    });

    it("reloads when Reload is tapped", async () => {
      const { onReload, onCheckAgain } = renderMessage({
        status: "updated-elsewhere",
      });

      await userEvent.click(screen.getByRole("button", { name: "Reload" }));

      expect(onReload).toHaveBeenCalledTimes(1);
      expect(onCheckAgain).not.toHaveBeenCalled();
    });
  });

  describe("closed by the browser (database-close-handling)", () => {
    it("shows the whole message as one alert with only a Reload button", () => {
      renderMessage({ status: "closed-by-browser" });

      expect(screen.getByRole("alert").textContent).toBe(CLOSED_TEXT);
      expect(
        screen.getAllByRole("button").map((button) => button.textContent),
      ).toEqual(["Reload"]);
    });

    it("reloads, and doesn't check again, when Reload is tapped", async () => {
      const { onReload, onCheckAgain } = renderMessage({
        status: "closed-by-browser",
      });

      await userEvent.click(screen.getByRole("button", { name: "Reload" }));

      expect(onReload).toHaveBeenCalledTimes(1);
      expect(onCheckAgain).not.toHaveBeenCalled();
    });

    it("leaves focus where it was", () => {
      renderMessage({ status: "closed-by-browser" });

      expect(document.activeElement).toBe(document.body);
    });
  });

  it("keeps the app name as the page heading", () => {
    renderMessage({ status: "newer-version" });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "storva",
    );
  });

  it("leaves its title in neutral text, not an area accent (ui-palette-refresh edge case)", () => {
    renderMessage({ status: "newer-version" });

    // No colour of its own: it inherits the body colour, colors.text.
    expect(screen.getByRole("heading", { level: 1 }).style.color).toBe("");
  });

  it("can trigger its action from the keyboard", async () => {
    const user = userEvent.setup();
    const { onCheckAgain } = renderMessage({ status: "newer-version" });

    await user.tab();
    await user.keyboard("{Enter}");

    expect(onCheckAgain).toHaveBeenCalledTimes(1);
  });

  it.each<DatabaseBlockReason>([
    { status: "newer-version" },
    { status: "failed", errorName: "QuotaExceededError" },
    { status: "updated-elsewhere" },
    { status: "closed-by-browser" },
  ])("has no detectable accessibility violations ($status)", async (reason) => {
    const { container } = renderMessage(reason);

    expect(await axe(container)).toHaveNoViolations();
  });
});
