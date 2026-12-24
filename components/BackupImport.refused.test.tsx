import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  backupData,
  backupFile,
  seedBackupDatabase,
} from "@/testing/backupFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  importButton,
  jsonFile,
  logLines,
  renderImport,
  UNCHANGED,
} from "@/testing/importScreen";
import { snapshotStores } from "@/testing/unreadableHistoryFixtures";

const databases = testDatabaseFactory("storva-import-refused");
const LIMIT = 52_428_800;
const TOO_BIG = "This file is too big. The limit is 50 MB.";
const UNREADABLE = "Couldn't read this file. Choose it again.";
const NOT_A_BACKUP = "This file isn't a storva backup, or it is incomplete.";
const NEWER =
  "This backup was made by a newer version of storva. Update storva first.";
const DAMAGED = "This backup is damaged and can't be imported.";
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function choose(file: File) {
  const db = databases.open();
  await seedBackupDatabase(db);
  const before = await snapshotStores(db);
  const view = renderImport(db);
  await view.user.upload(view.input, file);
  return { db, before, ...view };
}

const data = backupData();
const text = JSON.stringify(backupFile());
const [bench] = data.exercises;
const offset = "2026-01-01T12:00:00.000+02:00";

function withData(change: object) {
  return jsonFile(
    { ...backupFile(), data: { ...data, ...change } },
    "private-name.json",
  );
}

const REFUSED: [string, () => File, string][] = [
  ["an empty file", () => jsonFile(""), NOT_A_BACKUP],
  ["text that is not JSON", () => jsonFile("not json"), NOT_A_BACKUP],
  ["a file cut in half", () => jsonFile(text.slice(0, 900)), NOT_A_BACKUP],
  ["an empty object", () => jsonFile("{}"), NOT_A_BACKUP],
  [
    "schemaVersion 2",
    () => jsonFile({ ...backupFile(), schemaVersion: 2 }),
    NEWER,
  ],
  [
    "a createdAt with an offset",
    () =>
      withData({
        muscleGroups: [{ ...data.muscleGroups[0], createdAt: offset }],
      }),
    `${DAMAGED} Damaged: Muscle groups.`,
  ],
  [
    "a bad archivedAt",
    () => withData({ workouts: [{ ...data.workouts[0], archivedAt: "x" }] }),
    `${DAMAGED} Damaged: Workouts.`,
  ],
  [
    "an id twice in one store",
    () => withData({ exercises: [bench, bench] }),
    `${DAMAGED} Damaged: Exercises.`,
  ],
  [
    "a bad session and a bad exercise",
    () => withData({ workoutSessions: [{}], exercises: [{}] }),
    `${DAMAGED} Damaged: Exercises, Training sessions.`,
  ],
  [
    "a missing exportedAt",
    () => jsonFile({ ...backupFile(), exportedAt: undefined }),
    DAMAGED,
  ],
];

async function expectRefused(
  view: Awaited<ReturnType<typeof choose>>,
  message: string,
) {
  expect((await screen.findByRole("alert")).textContent).toBe(
    `${message} ${UNCHANGED}`,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(await snapshotStores(view.db)).toEqual(view.before);
  expect(logLines(warn)).toHaveLength(1);
  expect(importButton().getAttribute("aria-disabled")).toBe("false");
}

describe("files refused (data-import criterion 1)", () => {
  it.each(REFUSED)("refuses %s", async (_, file, message) => {
    const view = await choose(file());

    await expectRefused(view, message);
    const line = JSON.stringify(logLines(warn)[0]);
    for (const value of ["Bench press", "private-name", "+02:00", bench.id]) {
      expect(line).not.toContain(value);
    }
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("refuses 52,428,801 bytes without reading the content", async () => {
    const read = vi.spyOn(FileReader.prototype, "readAsText");
    const file = jsonFile(backupFile());
    Object.defineProperty(file, "size", { value: LIMIT + 1 });

    const view = await choose(file);

    await expectRefused(view, TOO_BIG);
    expect(read).not.toHaveBeenCalled();
  });

  it("lets exactly 52,428,800 bytes pass the size check", async () => {
    const file = jsonFile(backupFile());
    Object.defineProperty(file, "size", { value: LIMIT });

    await choose(file);

    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("refuses a file that can't be read", async () => {
    vi.spyOn(FileReader.prototype, "readAsText").mockImplementation(function (
      this: FileReader,
    ) {
      this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>);
    });

    const view = await choose(jsonFile(backupFile()));

    await expectRefused(view, UNREADABLE);
  });

  it("logs five paths per damaged list and still names both types", async () => {
    const view = await choose(
      withData({
        exercises: Array.from({ length: 1000 }, () => ({})),
        workouts: [{ ...data.workouts[0], name: 7 }],
      }),
    );

    await expectRefused(view, `${DAMAGED} Damaged: Exercises, Workouts.`);
    const paths = logLines(warn)[0].context.issuePaths as string[];
    expect(paths.filter((p) => p.startsWith("data.exercises."))).toHaveLength(
      5,
    );
    expect(paths.filter((p) => !p.startsWith("data.exercises."))).toEqual([
      "data.workouts.0.name",
    ]);
  });
});
