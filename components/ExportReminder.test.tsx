import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { colors, sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { contrastRatio, toRgb } from "@/testing/colors";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addFinished,
  findReminderBox,
  laterButton,
  PERSISTED,
  reminderBox,
  REMINDER_TEXT,
} from "@/testing/exportReminderScreen";
import { holdStore, releaseHeldStores } from "@/testing/rawIndexedDb";
import ExportReminder from "./ExportReminder";

const DATABASE_NAME = "storva-export-reminder-component";
const databases = testDatabaseFactory(DATABASE_NAME);

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  await databases.dispose();
});

function screenWith(db: StorvaDatabase, children: React.ReactNode) {
  return withAppShell(<main>{children}</main>, {
    db,
    storagePersistence: PERSISTED,
  });
}

async function renderReminder() {
  const db = databases.open();
  await addFinished(db);
  const user = userEvent.setup();
  const view = render(screenWith(db, <ExportReminder />));
  const box = await findReminderBox();
  return { db, user, box, ...view };
}

describe("ExportReminder: sizes, wrapping and contrast (criterion 6)", () => {
  it("makes the link and the button at least a touch target tall, in a wrapping row", async () => {
    await renderReminder();
    const link = screen.getByRole("link", { name: "Go to Backup" });
    const button = laterButton();

    for (const control of [link, button]) {
      expect(parseFloat(control.style.minHeight)).toBeGreaterThanOrEqual(
        sizing.touchTarget,
      );
    }
    expect(link.parentElement).toBe(button.parentElement);
    expect(link.parentElement!.style.flexWrap).toBe("wrap");
  });

  it("draws the text and the link on the surface colour at 4.5:1 or more", async () => {
    const { box } = await renderReminder();
    const text = screen.getByText(REMINDER_TEXT);
    const link = screen.getByRole("link", { name: "Go to Backup" });

    expect(box.style.backgroundColor).toBe(toRgb(colors.surface));
    // The paragraph inherits the body colour, colors.text (app/layout.tsx).
    expect(text.style.color).toBe("");
    expect(link.style.color).toBe(toRgb(colors.text));
    expect(contrastRatio(colors.text, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe("ExportReminder: Later's edges", () => {
  it("writes once on a second tap while the first is still saving", async () => {
    const { db, user } = await renderReminder();
    const put = vi.spyOn(db.meta, "put");
    const held = await holdStore(DATABASE_NAME, "meta");

    await user.click(laterButton());
    await user.click(laterButton());
    await act(() => held.release());

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("leaves focus alone when Home was left before the save finished", async () => {
    const { db, user, rerender } = await renderReminder();
    const held = await holdStore(DATABASE_NAME, "meta");
    await user.click(laterButton());

    rerender(screenWith(db, <h2 tabIndex={-1}>Another screen</h2>));
    await act(() => held.release());

    await waitFor(async () =>
      expect(await db.meta.get("exportReminderDismissedAt")).toBeTruthy(),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(document.activeElement).toBe(document.body);
  });

  it("leaves focus on the body when Home has no h2", async () => {
    const { user } = await renderReminder();
    const consoleError = vi.spyOn(console, "error");

    await user.click(laterButton());

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(document.activeElement).toBe(document.body);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("renders nothing without a database", () => {
    const { container } = render(
      withAppShell(<ExportReminder />, { storagePersistence: PERSISTED }),
    );

    expect(container.textContent).toBe("");
  });
});
