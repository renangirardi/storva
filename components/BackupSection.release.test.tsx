import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chooseFile,
  click,
  disabled,
  escape,
  expectWorks,
  type Flow,
  otherThan,
  type Screen,
  seedFlows,
} from "@/testing/backupFlows";
import { FAILED_TEXT, STARTED_TEXT } from "@/testing/backupScreen";
import { spyOnDownloads } from "@/testing/downloadSpy";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  FAILED_TEXT as IMPORT_FAILED_TEXT,
  renderImport,
  UNCHANGED,
} from "@/testing/importScreen";

const databases = testDatabaseFactory("storva-backup-release");
let downloads: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  downloads = spyOnDownloads();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  downloads.restore();
  await databases.dispose();
});

interface Ending {
  name: string;
  flow: Flow;
  damaged?: boolean;
  /** Arranges a failure before the flow starts and returns how to undo it. */
  arrange?: () => () => void;
  start: (view: Screen) => void;
  /** Answers the dialog when there is one, and waits for the end. */
  end: () => Promise<void>;
}

const exportTap = () => click("Export");
const pick = ({ input }: Screen) => chooseFile(input);
const shows = (text: string) => async () =>
  void (await screen.findByText(text));
const answer = (reply: () => void, then?: () => Promise<void>) => async () => {
  await screen.findByRole("dialog");
  reply();
  await then?.();
};
const imported = async () =>
  void (await screen.findByText(/^Backup imported\./));
const throwOn = (method: "getAll" | "clear" | "count") => () => {
  const spy = vi
    .spyOn(IDBObjectStore.prototype, method)
    .mockImplementation(function () {
      throw new DOMException("Injected failure", "UnknownError");
    });
  return () => spy.mockRestore();
};

const ENDINGS: Ending[] = [
  {
    name: "an export succeeds",
    flow: "export",
    start: exportTap,
    end: shows(STARTED_TEXT),
  },
  {
    name: "an export fails to read",
    flow: "export",
    arrange: throwOn("getAll"),
    start: exportTap,
    end: shows(FAILED_TEXT),
  },
  {
    name: "the damage dialog is cancelled",
    flow: "export",
    damaged: true,
    start: exportTap,
    end: answer(() => click("Cancel")),
  },
  {
    name: "the damage dialog is closed with Escape",
    flow: "export",
    damaged: true,
    start: exportTap,
    end: answer(escape),
  },
  {
    name: "a confirmed export succeeds",
    flow: "export",
    damaged: true,
    start: exportTap,
    end: answer(() => click("Export without them"), shows(STARTED_TEXT)),
  },
  {
    name: "a confirmed export fails",
    flow: "export",
    damaged: true,
    arrange: () => {
      const save = downloads.click.getMockImplementation()!;
      downloads.click.mockImplementation(() => {
        throw new TypeError("Injected failure");
      });
      return () => void downloads.click.mockImplementation(save);
    },
    start: exportTap,
    end: answer(() => click("Export without them"), shows(FAILED_TEXT)),
  },
  {
    name: "a file is refused",
    flow: "import",
    start: ({ input }) => chooseFile(input, {} as never),
    end: shows(
      `This file isn't a storva backup, or it is incomplete. ${UNCHANGED}`,
    ),
  },
  {
    name: "a file can't be read",
    flow: "import",
    arrange: () => {
      const spy = vi
        .spyOn(FileReader.prototype, "readAsText")
        .mockImplementation(function (this: FileReader) {
          queueMicrotask(() => this.dispatchEvent(new ProgressEvent("error")));
        });
      return () => spy.mockRestore();
    },
    start: pick,
    end: shows(`Couldn't read this file. Choose it again. ${UNCHANGED}`),
  },
  {
    name: "the counts can't be read",
    flow: "import",
    arrange: throwOn("count"),
    start: pick,
    end: shows(IMPORT_FAILED_TEXT),
  },
  {
    name: "the confirmation is cancelled",
    flow: "import",
    start: pick,
    end: answer(() => click("Cancel")),
  },
  {
    name: "the confirmation is closed with Escape",
    flow: "import",
    start: pick,
    end: answer(escape),
  },
  {
    name: "a replacement succeeds",
    flow: "import",
    start: pick,
    end: answer(() => click("Replace all data"), imported),
  },
  {
    name: "a replacement fails",
    flow: "import",
    start: pick,
    end: answer(() => {
      throwOn("clear")();
      click("Replace all data");
    }, shows(IMPORT_FAILED_TEXT)),
  },
];

describe("the lock is released (data-import criterion 6)", () => {
  it.each(ENDINGS)("lets the other flow work after $name", async (ending) => {
    const db = await seedFlows(databases.open(), ending.damaged);
    const view = renderImport(db);
    const other = otherThan(ending.flow);
    const undo = ending.arrange?.();

    ending.start(view);
    expect(disabled(other)).toBe("true");
    await ending.end();
    await waitFor(() => expect(disabled(other)).toBe("false"));
    expect(screen.queryByRole("dialog")).toBeNull();

    undo?.();
    await expectWorks(other, view, ending.damaged);
  });
});
