import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { validateBackup } from "@/lib/backup/validateBackup";
import { sizing } from "@/styles/tokens";
import {
  EXPORTED_AT,
  lastExportAt,
  seedDamagedBackup,
  storedData,
  writeDamaged,
} from "@/testing/backupFixtures";
import {
  cancelButton,
  confirmButton,
  DAMAGE_MESSAGE,
  exportButton,
  renderBackupSection,
  STARTED_TEXT,
} from "@/testing/backupScreen";
import { downloadedJson, spyOnDownloads } from "@/testing/downloadSpy";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { setDeviceClock } from "@/testing/sessionFixtures";

const databases = testDatabaseFactory("storva-backup-damaged");
const PREVIOUS = "2026-01-01T00:00:00.000Z";
let spy: ReturnType<typeof spyOnDownloads>;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  spy = spyOnDownloads();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  spy.restore();
  await databases.dispose();
});

async function open(seed = true) {
  const db = databases.open();
  const seeded = seed ? await seedDamagedBackup(db) : undefined;
  await db.meta.put({ key: "lastExportAt", value: PREVIOUS });
  setDeviceClock(new Date(EXPORTED_AT));
  const { user } = renderBackupSection(db);
  return { db, user, seeded: seeded! };
}

async function openDialog(
  user: ReturnType<typeof renderBackupSection>["user"],
) {
  await user.click(exportButton());
  return screen.findByRole("dialog");
}

const items = (dialog: HTMLElement) =>
  within(dialog)
    .queryAllByRole("listitem")
    .map((item) => item.textContent);

/** The dialog's text in reading order: message, headings and lines. */
const described = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll("p, li")].map((node) => node.textContent);

describe("damaged data is listed first (data-export criterion 3)", () => {
  it("downloads nothing and lists exactly what is left out or stripped", async () => {
    const { db, user } = await open();

    const dialog = await openDialog(user);

    expect(described(dialog)).toEqual([
      DAMAGE_MESSAGE,
      "Left out of the backup:",
      "Exercises (2): Bench press, 1 with no readable name",
      "Training sessions (1): Push day (30 Nov 2026, 18:05)",
      "Backed up without the damaged part:",
      "Muscle groups of these exercises (1): Squat",
      "Archived state of these workouts (1): Leg day. They come back as active.",
    ]);
    expect(document.activeElement).toBe(cancelButton());
    expect(spy.downloads).toEqual([]);
    expect(await lastExportAt(db)).toBe(PREVIOUS);
    expect(screen.queryByText(STARTED_TEXT)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows only the heading and line of a lone stripped exercise", async () => {
    const db = databases.open();
    const squat = loadExercise("Squat");
    await writeDamaged(db, "exercises", { ...squat, muscleGroupIds: "x" });
    const { user } = renderBackupSection(db);

    const dialog = await openDialog(user);

    expect(described(dialog)).toEqual([
      DAMAGE_MESSAGE,
      "Backed up without the damaged part:",
      "Muscle groups of these exercises (1): Squat",
    ]);
  });

  it("lists records under Date and array keys without showing the keys", async () => {
    const db = databases.open();
    await writeDamaged(db, "workouts", { id: new Date("2026-01-01") });
    await writeDamaged(db, "muscle_groups", { id: ["SECRET-KEY"] });
    const { user } = renderBackupSection(db);

    const dialog = await openDialog(user);

    expect(items(dialog)).toEqual([
      "Workouts (1): 1 with no readable name",
      "Muscle groups (1): 1 with no readable name",
    ]);
    expect(dialog.textContent).not.toContain("SECRET");
  });

  it("shows a name with markup as plain text", async () => {
    const db = databases.open();
    await writeDamaged(db, "exercises", { id: "x", name: "<b>Squat</b>" });
    const { user } = renderBackupSection(db);

    const dialog = await openDialog(user);

    expect(items(dialog)).toEqual(["Exercises (1): <b>Squat</b>"]);
    expect(dialog.querySelector("b")).toBeNull();
  });

  it("logs each record left out once per app run, with schema paths only", async () => {
    const db = databases.open();
    await writeDamaged(db, "exercises", {
      id: "SECRET-LOG-KEY",
      name: "SECRET-NAME",
      defaultRestSec: "SECRET-REST",
    });
    const { user } = renderBackupSection(db);
    await openDialog(user);
    await user.click(cancelButton());

    await openDialog(user);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).toContain("Exercise can't be read");
    expect(JSON.stringify(warn.mock.calls)).toContain("defaultRestSec");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("SECRET");
  });

  it("describes the dialog with a focusable, scrollable list that passes axe", async () => {
    const { user } = await open();

    const dialog = await openDialog(user);

    const details = document.getElementById(
      dialog.getAttribute("aria-describedby") as string,
    ) as HTMLElement;
    expect(details.textContent).toContain("Left out of the backup:");
    expect(details.tabIndex).toBe(0);
    expect(details.style.overflowY).toBe("auto");
    expect(details.contains(confirmButton())).toBe(false);
    expect(confirmButton().style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(cancelButton().style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(await axe(dialog)).toHaveNoViolations();
  });
});

describe("after the dialog (data-export criterion 4)", () => {
  it.each([
    ["Cancel", () => fireEvent.click(cancelButton())],
    [
      "Escape",
      () =>
        fireEvent(
          screen.getByRole("dialog"),
          new Event("cancel", { cancelable: true }),
        ),
    ],
  ])("exports and records nothing on %s", async (_, dismiss) => {
    const { db, user } = await open();
    const before = await storedData(db);
    await openDialog(user);

    dismiss();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(exportButton());
    expect(spy.downloads).toEqual([]);
    expect(await lastExportAt(db)).toBe(PREVIOUS);
    expect(await storedData(db)).toEqual(before);
  });

  it("exports everything else on Export without them, leaving stored records alone", async () => {
    const { db, user, seeded } = await open();
    const before = await storedData(db);
    await openDialog(user);

    await user.click(confirmButton());
    await screen.findByText(STARTED_TEXT);

    const file = await downloadedJson(spy.downloads[0]);
    expect(validateBackup(file).status).toBe("valid");
    const squat = { ...seeded.squat } as Record<string, unknown>;
    delete squat.muscleGroupIds;
    expect(file.data.exercises).toEqual(
      expect.arrayContaining([seeded.running, squat]),
    );
    expect(file.data.exercises).toHaveLength(2);
    expect(file.data.workouts).toEqual(
      expect.arrayContaining([seeded.arms, seeded.legDay]),
    );
    expect(file.data.workouts).toHaveLength(2);
    expect(file.data.workoutSessions).toEqual([seeded.session]);
    expect(file.data.muscleGroups).toEqual(before.muscleGroups);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(exportButton());
    expect(await storedData(db)).toEqual(before);
    await waitFor(async () => expect(await lastExportAt(db)).toBe(EXPORTED_AT));
  });

  it("exports what was read at the tap, whatever changes while the dialog is open", async () => {
    const { db, user, seeded } = await open();
    await openDialog(user);
    await act(async () => {
      await db.exercises.add(loadExercise("Added later"));
      await db.exercises.put({ ...seeded.running, name: "Bench press" });
      await writeDamaged(db, "exercises", loadExercise("Repaired"));
      await db.workouts.delete(seeded.arms.id);
    });
    vi.setSystemTime(new Date("2027-01-02T12:00:00.000Z"));

    await user.click(confirmButton());
    await screen.findByText(STARTED_TEXT);

    const file = await downloadedJson(spy.downloads[0]);
    const names = (list: { name: string }[]) => list.map((r) => r.name).sort();
    expect(names(file.data.exercises)).toEqual(["Running", "Squat"]);
    expect(names(file.data.workouts)).toEqual(["Arms", "Leg day"]);
    expect(file.exportedAt).toBe(EXPORTED_AT);
    await waitFor(async () => expect(await lastExportAt(db)).toBe(EXPORTED_AT));
  });

  it("makes a valid file of empty arrays when everything is damaged", async () => {
    const db = databases.open();
    await db.muscleGroups.clear();
    await writeDamaged(db, "exercises", { id: "a" });
    const { user } = renderBackupSection(db);
    await openDialog(user);

    await user.click(confirmButton());
    await screen.findByText(STARTED_TEXT);

    const file = await downloadedJson(spy.downloads[0]);
    expect(Object.values(file.data)).toEqual([[], [], [], []]);
    expect(validateBackup(file).status).toBe("valid");
  });

  it("makes one download for two taps on Export without them", async () => {
    const { user } = await open();
    await openDialog(user);
    const confirm = confirmButton();

    act(() => {
      confirm.click();
      confirm.click();
    });
    await screen.findByText(STARTED_TEXT);

    expect(spy.downloads).toHaveLength(1);
  });

  it("asks again on a later export", async () => {
    const { user } = await open();
    await openDialog(user);
    await user.click(confirmButton());
    await screen.findByText(STARTED_TEXT);

    await openDialog(user);

    expect(screen.queryByText(STARTED_TEXT)).toBeNull();
    expect(spy.downloads).toHaveLength(1);
  });
});
