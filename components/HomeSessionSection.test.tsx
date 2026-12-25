import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import HomePage from "@/app/page";
import { startWorkoutSession } from "@/lib/db/startWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { deleteRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  setDeviceClock,
  STARTED_AT,
  unreadableRecord,
  withEntry,
} from "@/testing/sessionFixtures";
import HomeSessionSection from "./HomeSessionSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-home-session-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

const FINISHED_NOTICE =
  'Your "Push day" workout from 30 Nov 2026 was finished automatically because the day changed. Exercise defaults were updated from the sets marked done.';
const DISCARDED_NOTICE =
  'Your "Push day" workout from 30 Nov 2026 was discarded automatically because the day changed and no set was marked done.';

beforeEach(() => setDeviceClock(SAME_DAY));

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

describe("HomeSessionSection", () => {
  it("renders nothing before the database is open", () => {
    const { container } = render(withAppShell(<HomeSessionSection />));

    expect(container.innerHTML).toBe("");
  });

  it("offers Start a workout when no session is in progress", async () => {
    const db = databases.open();
    await seedPushDay(db);

    render(withAppShell(<HomeSessionSection />, { db }));

    expect(
      await screen.findByRole("region", { name: "Start a workout" }),
    ).toBeTruthy();
  });

  it("shows Workout in progress with the name, start time, Resume and Discard (scope item 3)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);

    render(withAppShell(<HomeSessionSection />, { db }));

    const region = await screen.findByRole("region", {
      name: "Workout in progress",
    });
    expect(within(region).getByText("Push day")).toBeTruthy();
    expect(within(region).getByText("Started 30 Nov 2026, 18:05")).toBeTruthy();
    expect(
      within(region).getByRole("link", { name: "Resume" }).getAttribute("href"),
    ).toBe("/session");
    expect(
      within(region).getByRole("button", { name: "Discard workout" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: "Start a workout" }),
    ).toBeNull();
  });

  it("switches live to Workout in progress when another window starts one (Edge cases)", async () => {
    const db = databases.open();
    const { workout } = await seedPushDay(db);
    render(withAppShell(<HomeSessionSection />, { db }));
    await screen.findByRole("region", { name: "Start a workout" });
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await startWorkoutSession(otherWindow, workout.id, STARTED_AT);

    expect(
      await screen.findByRole("region", { name: "Workout in progress" }),
    ).toBeTruthy();
  });

  it("goes back to Start a workout after Discard from Home (criterion 10)", async () => {
    const db = databases.open();
    const { bench, running } = await seedPushDaySession(db);
    const user = userEvent.setup();
    render(withAppShell(<HomeSessionSection />, { db }));
    await screen.findByRole("region", { name: "Workout in progress" });

    await user.click(screen.getByRole("button", { name: "Discard workout" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));

    expect(
      await screen.findByRole("region", { name: "Start a workout" }),
    ).toBeTruthy();
    expect(await db.workoutSessions.count()).toBe(0);
    expect(await db.exercises.toArray()).toEqual([bench, running]);
  });

  it("never offers a session from an earlier day for resuming", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    setDeviceClock(NEXT_DAY);

    render(withAppShell(<HomeSessionSection />, { db }));

    expect(
      await screen.findByRole("region", { name: "Start a workout" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: "Workout in progress" }),
    ).toBeNull();
  });

  it("explains a session it cannot read", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    // A malformed in-progress record, as only an import could leave.
    await db.workoutSessions.add({ id: "s1", status: "in-progress" } as never);

    render(withAppShell(<HomeSessionSection />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "storva can't read this workout in progress, so it can't be resumed or finished. Nothing has been deleted. To start another workout, discard it first.",
    );
  });

  it("has no detectable accessibility violations with a session in progress", async () => {
    const db = databases.open();
    await seedPushDaySession(db);

    const { container } = render(withAppShell(<HomeSessionSection />, { db }));
    await screen.findByRole("region", { name: "Workout in progress" });

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Home after an expiry (criteria 19b-19d)", () => {
  it("finishes a session with a done set, shows Start a workout and the finished notice with OK", async () => {
    const db = databases.open();
    const seeded = await seedPushDaySession(db);
    await db.workoutSessions.put(
      withEntry(seeded.session, 0, { sets: [loadSet(12, 8)] }),
    );
    setDeviceClock(NEXT_DAY);

    render(withAppShell(<HomePage />, { db }));

    expect(await screen.findByText(FINISHED_NOTICE)).toBeTruthy();
    expect(
      await screen.findByRole("region", { name: "Start a workout" }),
    ).toBeTruthy();
    expect(
      screen.getByText(FINISHED_NOTICE).closest("[role='status']"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "OK" })).toBeTruthy();
    expect((await db.workoutSessions.get(seeded.session.id))?.status).toBe(
      "finished",
    );
    expect((await db.exercises.get(seeded.bench.id))?.measurement).toEqual({
      kind: "load",
      defaultLoadKg: 12,
      defaultReps: 8,
    });
  });

  it("deletes a session with no done set and shows the discarded notice (criterion 19c)", async () => {
    const db = databases.open();
    const { bench, running } = await seedPushDaySession(db);
    setDeviceClock(NEXT_DAY);

    render(withAppShell(<HomePage />, { db }));

    expect(await screen.findByText(DISCARDED_NOTICE)).toBeTruthy();
    expect(await db.workoutSessions.count()).toBe(0);
    expect(await db.exercises.toArray()).toEqual([bench, running]);
  });

  it("keeps the notice across a reload, and OK removes it from meta (criterion 19d)", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    setDeviceClock(NEXT_DAY);
    const user = userEvent.setup();
    const { unmount } = render(withAppShell(<HomePage />, { db }));
    await screen.findByText(DISCARDED_NOTICE);

    unmount();
    render(withAppShell(<HomePage />, { db }));
    await user.click(await screen.findByRole("button", { name: "OK" }));

    await waitFor(() =>
      expect(screen.queryByText(DISCARDED_NOTICE)).toBeNull(),
    );
    expect(await db.meta.get("sessionExpiryNotice")).toBeUndefined();
  });
});

describe("focus after a discard on Home (criterion 10b)", () => {
  const UNREADABLE = "Discard workout that can't be read";

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  async function discard(name: string) {
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
  }

  function heading(name: string) {
    return screen.getAllByRole("heading", { level: 2, name })[0];
  }

  it.each(["readable", "unreadable"])(
    "goes to Start a workout when the last one, %s, is discarded",
    async (kind) => {
      const db = databases.open();
      if (kind === "readable") {
        await seedPushDaySession(db);
      } else {
        await seedPushDay(db);
        await addRawSessions(db, unreadableRecord());
      }
      render(withAppShell(<HomePage />, { db }));

      await discard(kind === "readable" ? "Discard workout" : UNREADABLE);

      await waitFor(() =>
        expect(document.activeElement).toBe(heading("Start a workout")),
      );
      expect(heading("Start a workout").getAttribute("tabindex")).toBe("-1");
    },
  );

  it.each([
    ["the readable one", "Discard workout", UNREADABLE],
    ["the unreadable one", UNREADABLE, "Discard workout"],
  ])(
    "goes to the section left when %s of two is discarded",
    async (_label, discarded, left) => {
      const db = databases.open();
      await seedPushDaySession(db);
      await addRawSessions(db, unreadableRecord());
      render(withAppShell(<HomePage />, { db }));

      await discard(discarded);

      await waitFor(() =>
        expect(document.activeElement).toBe(heading("Workout in progress")),
      );
      const section = heading("Workout in progress").closest("section")!;
      expect(within(section).getByRole("button", { name: left })).toBeTruthy();
    },
  );

  it("goes to the first of two sections left", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    await addRawSessions(
      db,
      unreadableRecord({ id: "a" }),
      unreadableRecord({ id: "b" }),
    );
    render(withAppShell(<HomePage />, { db }));

    await discard(`${UNREADABLE}, 1 of 2`);

    await waitFor(() =>
      expect(document.activeElement).toBe(heading("Workout in progress")),
    );
    expect(
      within(heading("Workout in progress").closest("section")!).getByRole(
        "button",
        { name: UNREADABLE },
      ),
    ).toBeTruthy();
  });

  it("stays on the button after a failed discard", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    const deletes = spyOnStore("workout_sessions", "delete", () => true);
    render(withAppShell(<HomePage />, { db }));

    await discard("Discard workout");
    await screen.findByText("Couldn't discard the workout. Try again.");

    expect(deletes.failures).toBe(1);
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Discard workout" }),
      ),
    );
  });

  it("does not move for a session another window ended", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    render(withAppShell(<HomePage />, { db }));
    await screen.findByRole("link", { name: "Resume" });
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await otherWindow.workoutSessions.delete(session.id);

    await screen.findByRole("region", { name: "Start a workout" });
    expect(document.activeElement).toBe(document.body);
  });

  it("does not move when the discard found nothing left", async () => {
    const db = databases.open();
    const { session } = await seedPushDaySession(db);
    render(withAppShell(<HomePage />, { db }));
    await screen.findByRole("link", { name: "Resume" });
    await deleteRawRecord(DATABASE_NAME, "workout_sessions", session.id);

    await discard("Discard workout");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Discard workout" }),
    );
  });
});
