import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import DiscardWorkoutButton from "./DiscardWorkoutButton";

const databases = testDatabaseFactory("storva-discard-button-test");

const CONFIRMATION =
  "Discard this workout? The sets you entered will be lost. Exercise defaults stay as they are.";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderButton() {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const onDiscarded = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <DiscardWorkoutButton
      db={db}
      sessionId={seeded.session.id}
      onDiscarded={onDiscarded}
    />,
  );
  return { db, user, onDiscarded, ...seeded, ...view };
}

function discardButton() {
  return screen.getByRole("button", { name: "Discard workout" });
}

describe("DiscardWorkoutButton (criterion 10)", () => {
  it("asks for confirmation with focus on Cancel", async () => {
    const { user } = await renderButton();

    await user.click(discardButton());

    expect((await screen.findByRole("dialog")).textContent).toContain(
      CONFIRMATION,
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancel" }),
    );
  });

  it("changes nothing on Cancel and returns focus", async () => {
    const { db, user, session, onDiscarded } = await renderButton();
    await user.click(discardButton());

    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(discardButton());
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
    expect(onDiscarded).not.toHaveBeenCalled();
  });

  it("deletes the session on Discard, leaving the exercises byte-for-byte", async () => {
    const { db, user, bench, running, onDiscarded } = await renderButton();
    await user.click(discardButton());

    await user.click(await screen.findByRole("button", { name: "Discard" }));

    await waitFor(() => expect(onDiscarded).toHaveBeenCalledTimes(1));
    expect(await db.workoutSessions.count()).toBe(0);
    expect(await db.exercises.toArray()).toEqual([bench, running]);
  });

  it("discards once for a double tap on Discard", async () => {
    const { user, onDiscarded } = await renderButton();
    await user.click(discardButton());
    const confirm = await screen.findByRole("button", { name: "Discard" });

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(onDiscarded).toHaveBeenCalled());
    expect(onDiscarded).toHaveBeenCalledTimes(1);
  });

  it("does not report a discard when another window already ended the session", async () => {
    const { db, user, session, onDiscarded } = await renderButton();
    await user.click(discardButton());
    await screen.findByRole("dialog");
    await db.workoutSessions.delete(session.id);

    await user.click(screen.getByRole("button", { name: "Discard" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onDiscarded).not.toHaveBeenCalled();
  });

  it("shows Couldn't discard and logs when the delete fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { db, user, session } = await renderButton();
    await user.click(discardButton());
    await screen.findByRole("dialog");
    vi.spyOn(db.workoutSessions, "delete").mockRejectedValueOnce(
      new Error("Quota"),
    );

    await user.click(screen.getByRole("button", { name: "Discard" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't discard the workout. Try again.",
    );
    expect(consoleError).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
  });

  it("has no detectable accessibility violations with the dialog open", async () => {
    const { user, container } = await renderButton();
    await user.click(discardButton());
    await screen.findByRole("dialog");

    expect(await axe(container)).toHaveNoViolations();
  });
});
