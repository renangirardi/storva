import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { HISTORY_MESSAGES } from "@/lib/domain/formatHistoryEntry";
import { expectLeadingActionIcon, expectNoIcon } from "@/testing/actionIcon";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { addRawSessions } from "@/testing/sessionFixtures";
import DeleteHistoryEntrySection from "./DeleteHistoryEntrySection";

const databases = testDatabaseFactory("storva-delete-history-entry-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderSection() {
  const db = databases.open();
  const { session } = historyPushDay();
  await addRawSessions(db, session);
  const onDeleted = vi.fn();
  const onNotFound = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <DeleteHistoryEntrySection
      db={db}
      id={session.id}
      onDeleted={onDeleted}
      onNotFound={onNotFound}
    />,
  );
  return { db, session, onDeleted, user, ...view };
}

function deleteButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Delete from history",
  });
}

describe("DeleteHistoryEntrySection icons (ui-icons-actions-lists criteria 2 and 3)", () => {
  it("puts the delete icon first in Delete from history, keeping its text and name", async () => {
    await renderSection();

    expectLeadingActionIcon(deleteButton(), "lucide-trash-2");
    expect(deleteButton().textContent).toBe("Delete from history");
  });

  it("puts the delete icon first in the dialog's Delete and none in Cancel", async () => {
    const { user } = await renderSection();

    await user.click(deleteButton());
    await screen.findByRole("dialog");

    const confirm = screen.getByRole("button", { name: "Delete" });
    expectLeadingActionIcon(confirm, "lucide-trash-2");
    expect(confirm.textContent).toBe("Delete");
    expectNoIcon(screen.getByRole("button", { name: "Cancel" }));
  });

  it("keeps the delete icon in currentColor while the delete runs (edge case: disabled)", async () => {
    const { user, onDeleted } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");

    act(() => screen.getByRole("button", { name: "Delete" }).click());

    expect(deleteButton().getAttribute("aria-disabled")).toBe("true");
    expectLeadingActionIcon(deleteButton(), "lucide-trash-2");
    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });

  it("keeps the icon beside the failure message when the delete fails (failure case)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, db } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");
    db.close();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      HISTORY_MESSAGES.deleteFailed,
    );
    expectLeadingActionIcon(deleteButton(), "lucide-trash-2");
  });

  it("has no detectable accessibility violations with the dialog open", async () => {
    const { user, container } = await renderSection();
    await user.click(deleteButton());
    await screen.findByRole("dialog");

    expect(await axe(container)).toHaveNoViolations();
  });
});
