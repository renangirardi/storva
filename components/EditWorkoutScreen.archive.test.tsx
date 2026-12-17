import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { colors, sizing } from "@/styles/tokens";
import { expectLeadingActionIcon } from "@/testing/actionIcon";
import { toRgb } from "@/testing/colors";
import {
  ARCHIVED_NOTE,
  DB_CLOCK,
  NOW,
  archiveButton,
  deleteButton,
  nameField,
  renderScreen,
  unarchiveButton,
  registerArchiveScreenLifecycle,
} from "@/testing/editWorkoutArchiveHarness";
import { routerPush } from "@/testing/nextNavigation";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

registerArchiveScreenLifecycle();

// Feature Brief docs/features/workout-archive.md, criterion 2 (edit screen,
// toggle, look and placement) and criterion 6 (Delete unchanged).

const REMOVED_SENTENCE = "Archived workouts don't appear in Home's Start list.";

describe("EditWorkoutScreen archive (workout-archive criterion 2)", () => {
  it("archives on one tap with no dialog, shows the note and focuses Unarchive workout", async () => {
    const { db, pushDay, user } = await renderScreen();
    expect(screen.queryByText(ARCHIVED_NOTE)).toBeNull();

    await user.click(archiveButton());

    const note = await screen.findByText(ARCHIVED_NOTE);
    expect(note.getAttribute("role")).toBe("status");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(unarchiveButton());
    expect(
      screen.queryByRole("button", { name: "Archive workout" }),
    ).toBeNull();
    expect(routerPush).not.toHaveBeenCalled();
    expect(await db.workouts.get(pushDay.id)).toEqual({
      ...pushDay,
      archivedAt: NOW.toISOString(),
      updatedAt: DB_CLOCK.toISOString(),
    });
  });

  it("unarchives on one tap: the note goes, the label returns and the key is removed", async () => {
    const { db, pushDay, user } = await renderScreen({ archived: true });
    expect(await screen.findByText(ARCHIVED_NOTE)).toBeTruthy();

    await user.click(unarchiveButton());

    await waitFor(() => expect(screen.queryByText(ARCHIVED_NOTE)).toBeNull());
    expect(document.activeElement).toBe(archiveButton());
    const stored = await db.workouts.get(pushDay.id);
    expect("archivedAt" in (stored as object)).toBe(false);
  });

  it("keeps archivedAt when an archived workout is renamed and saved", async () => {
    const { db, pushDay, user } = await renderScreen({ archived: true });

    await user.clear(nameField());
    await user.type(nameField(), "Push day (heavy)");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await db.workouts.get(pushDay.id)).toMatchObject({
      name: "Push day (heavy)",
      archivedAt: "2026-12-15T09:00:00.000Z",
    });
  });
});

describe("EditWorkoutScreen archive button look and placement (workout-archive criterion 2)", () => {
  it("names the button exactly Archive workout with a decorative archive icon", async () => {
    await renderScreen();

    const button = archiveButton();
    expect(button.textContent).toBe("Archive workout");
    expectLeadingActionIcon(button, "lucide-archive");
  });

  it("names the button exactly Unarchive workout with a decorative unarchive icon", async () => {
    await renderScreen({ archived: true });

    const button = unarchiveButton();
    expect(button.textContent).toBe("Unarchive workout");
    expectLeadingActionIcon(button, "lucide-archive-restore");
  });

  it("uses the amber outline style, not the danger or primary fill", async () => {
    await renderScreen();

    const style = archiveButton().style;
    expect(style.color).toBe(toRgb(colors.accentWorkouts));
    expect(style.borderColor || style.border).toContain(
      toRgb(colors.accentWorkouts),
    );
    expect(style.backgroundColor).toBe("transparent");
  });

  it.each([false, true])(
    "puts Archive first in one wrapping row shared with Delete workout (archived: %s)",
    async (archived) => {
      await renderScreen({ archived });

      const first = archived ? unarchiveButton() : archiveButton();
      const row = first.parentElement as HTMLElement;
      expect(deleteButton().parentElement).toBe(row);
      expect(row.style.flexWrap).toBe("wrap");
      expect(row.style.display).toBe("flex");
      expect(Array.from(row.children)).toEqual([first, deleteButton()]);
    },
  );

  it("gives both buttons at least the touch-target height", async () => {
    await renderScreen();

    for (const button of [archiveButton(), deleteButton()]) {
      expect(parseInt(button.style.minHeight, 10)).toBeGreaterThanOrEqual(
        sizing.touchTarget,
      );
    }
  });

  it("separates the buttons with a gap so a wrapped row keeps them apart", async () => {
    await renderScreen();

    expect(archiveButton().parentElement?.style.gap).not.toBe("");
  });

  it.each([false, true])(
    "never shows the removed sentence about Home's Start list (archived: %s)",
    async (archived) => {
      const { container } = await renderScreen({ archived });

      expect(container.textContent).not.toContain(REMOVED_SENTENCE);
    },
  );

  it("places the status note and the failure alert after the form and before the row", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user, container } = await renderScreen({ archived: true });
    vi.spyOn(db, "transaction").mockRejectedValue(new Error("write failed"));
    await user.click(unarchiveButton());
    const alert = await screen.findByRole("alert");

    const note = screen.getByText(ARCHIVED_NOTE);
    const form = container.querySelector("form") as HTMLElement;
    const row = unarchiveButton().parentElement as HTMLElement;
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(form, note)).toBe(true);
    expect(follows(note, alert)).toBe(true);
    expect(follows(alert, row)).toBe(true);
  });

  it("keeps the section labelled Delete (developer-confirmed)", async () => {
    await renderScreen();

    expect(
      within(screen.getByRole("region", { name: "Delete" })).getByRole(
        "button",
        { name: "Archive workout" },
      ),
    ).toBeTruthy();
  });

  it("has no detectable accessibility violations when archived with a failure alert", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container, db, user } = await renderScreen({ archived: true });
    vi.spyOn(db, "transaction").mockRejectedValue(new Error("write failed"));
    await user.click(unarchiveButton());
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable accessibility violations on an active workout", async () => {
    const { container } = await renderScreen();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("EditWorkoutScreen Delete next to Archive (workout-archive criterion 6)", () => {
  it("still opens the confirmation dialog and deletes an archived workout after confirming", async () => {
    const { db, pushDay, user } = await renderScreen({ archived: true });

    await user.click(deleteButton());
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/workouts"));
    expect(await db.workouts.get(pushDay.id)).toBeUndefined();
  });

  it("cancels the Delete dialog without touching an archived workout", async () => {
    const { db, pushDay, user } = await renderScreen({ archived: true });

    await user.click(deleteButton());
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });
});
