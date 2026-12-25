import { describe, expect, it } from "vitest";
import { shouldShowExportReminder } from "./shouldShowExportReminder";

const NOW = Date.parse("2026-12-24T12:00:00.000Z");
const PERSISTED = {
  persisted: true,
  supported: true,
  checkedAt: "2026-12-24T11:00:00.000Z",
};
const NOT_PERSISTED = { ...PERSISTED, persisted: false };

interface Row {
  row: string;
  lastExportAt?: unknown;
  latestFinishedAt?: string;
  dismissedAt?: unknown;
  storage?: typeof PERSISTED | null;
  shows: boolean;
}

function judge({
  lastExportAt,
  latestFinishedAt,
  dismissedAt,
  storage = PERSISTED,
}: Omit<Row, "row" | "shows">) {
  return shouldShowExportReminder(
    { lastExportAt, latestFinishedAt, dismissedAt },
    storage,
    NOW,
  );
}

const RECENT = "2026-12-23T18:00:00.000Z";
const OLD = "2026-12-01T12:00:00.000Z";
const FUTURE = "2026-12-25T12:00:00.000Z";

// docs/features/export-reminder.md, criterion 1: one case per table row.
const TABLE: Row[] = [
  { row: "never exported, nothing finished", shows: false },
  {
    row: "never exported, one finished",
    latestFinishedAt: "2026-12-24T11:59:00.000Z",
    shows: true,
  },
  {
    row: "storage state unknown",
    latestFinishedAt: "2026-12-24T11:59:00.000Z",
    storage: null,
    shows: false,
  },
  {
    row: "exported 14 days ago, finished 1 ms later",
    lastExportAt: "2026-12-10T12:00:00.000Z",
    latestFinishedAt: "2026-12-10T12:00:00.001Z",
    shows: true,
  },
  {
    row: "exported 1 ms short of 14 days ago",
    lastExportAt: "2026-12-10T12:00:00.001Z",
    latestFinishedAt: RECENT,
    shows: false,
  },
  {
    row: "not persistent, exported 3 days ago",
    lastExportAt: "2026-12-21T12:00:00.000Z",
    latestFinishedAt: RECENT,
    storage: NOT_PERSISTED,
    shows: true,
  },
  {
    row: "not persistent, exported 1 ms short of 3 days ago",
    lastExportAt: "2026-12-21T12:00:00.001Z",
    latestFinishedAt: RECENT,
    storage: NOT_PERSISTED,
    shows: false,
  },
  {
    row: "finished at the very time of the last export",
    lastExportAt: OLD,
    latestFinishedAt: OLD,
    shows: false,
  },
  {
    row: 'last export "x"',
    lastExportAt: "x",
    latestFinishedAt: OLD,
    shows: true,
  },
  { row: "last export 5", lastExportAt: 5, latestFinishedAt: OLD, shows: true },
  {
    row: "last export in the future",
    lastExportAt: FUTURE,
    latestFinishedAt: OLD,
    shows: true,
  },
  {
    row: "Later 1 ms short of 3 days ago",
    latestFinishedAt: RECENT,
    dismissedAt: "2026-12-21T12:00:00.001Z",
    shows: false,
  },
  {
    row: "Later 3 days ago",
    latestFinishedAt: RECENT,
    dismissedAt: "2026-12-21T12:00:00.000Z",
    shows: true,
  },
  {
    row: 'Later is "x"',
    latestFinishedAt: RECENT,
    dismissedAt: "x",
    shows: true,
  },
  {
    row: "Later in the future",
    latestFinishedAt: RECENT,
    dismissedAt: FUTURE,
    shows: true,
  },
];

describe("shouldShowExportReminder (criterion 1: the rule)", () => {
  it.each(TABLE)("$row: shows $shows", ({ shows, ...inputs }) => {
    expect(judge(inputs)).toBe(shows);
  });

  it("treats a time equal to now as past, not as the future", () => {
    const now = new Date(NOW).toISOString();

    expect(judge({ latestFinishedAt: RECENT, dismissedAt: now })).toBe(false);
    expect(judge({ lastExportAt: now, latestFinishedAt: OLD })).toBe(false);
  });

  it.each([
    ["a time with an offset", "2026-12-24T09:00:00.000-03:00"],
    ["a date without a time", "2026-12-24"],
    ["null", null],
    ["an empty string", ""],
  ])("counts %s as never exported and never put off", (_name, value) => {
    expect(
      judge({
        lastExportAt: value,
        dismissedAt: value,
        latestFinishedAt: OLD,
      }),
    ).toBe(true);
  });

  it("still says no to an old export when nothing is finished", () => {
    expect(judge({ lastExportAt: OLD, storage: NOT_PERSISTED })).toBe(false);
  });

  it("stays put off although the last export is long overdue", () => {
    expect(
      judge({
        lastExportAt: OLD,
        latestFinishedAt: RECENT,
        dismissedAt: RECENT,
      }),
    ).toBe(false);
  });
});
