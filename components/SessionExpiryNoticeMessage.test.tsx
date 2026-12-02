import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "@/lib/db/getSessionExpiryNotice";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { localTime } from "@/testing/sessionFixtures";
import SessionExpiryNoticeMessage from "./SessionExpiryNoticeMessage";

const databases = testDatabaseFactory("storva-expiry-notice-message-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

const TEXT =
  'Your "<b>Legs</b>" workout from 30 Nov 2026 was discarded automatically because the day changed and no set was marked done.';

async function renderWithNotice() {
  const db = databases.open();
  await db.meta.put({
    key: SESSION_EXPIRY_NOTICE_META_KEY,
    value: {
      outcome: "discarded",
      workoutName: "<b>Legs</b>",
      startedAt: localTime(2026, 10, 30, 18, 5).toISOString(),
    },
  });
  const user = userEvent.setup();
  const view = render(withAppShell(<SessionExpiryNoticeMessage />, { db }));
  await screen.findByText(TEXT);
  return { db, user, ...view };
}

describe("SessionExpiryNoticeMessage", () => {
  it("shows the notice as a status with an OK button, names as plain text", async () => {
    const { container } = await renderWithNotice();

    expect(screen.getByRole("status").textContent).toContain(TEXT);
    expect(screen.getByRole("button", { name: "OK" })).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
  });

  it("removes the notice on OK", async () => {
    const { db, user } = await renderWithNotice();

    await user.click(screen.getByRole("button", { name: "OK" }));

    await waitFor(() => expect(screen.queryByText(TEXT)).toBeNull());
    expect(await db.meta.get(SESSION_EXPIRY_NOTICE_META_KEY)).toBeUndefined();
  });

  it("keeps the notice and logs when OK cannot remove it", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { db, user } = await renderWithNotice();
    vi.spyOn(db.meta, "delete").mockRejectedValueOnce(new Error("Quota"));

    await user.click(screen.getByRole("button", { name: "OK" }));

    await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(1));
    expect(screen.getByText(TEXT)).toBeTruthy();
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = await renderWithNotice();

    expect(await axe(container)).toHaveNoViolations();
  });
});
