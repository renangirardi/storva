import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileText } from "./readFileText";

afterEach(() => vi.restoreAllMocks());

describe("readFileText", () => {
  it("gives the text of the file", async () => {
    await expect(readFileText(new Blob(["héllo"]))).resolves.toBe("héllo");
  });

  it("rejects when the file can't be read", async () => {
    vi.spyOn(FileReader.prototype, "readAsText").mockImplementation(function (
      this: FileReader,
    ) {
      this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>);
    });

    await expect(readFileText(new Blob(["x"]))).rejects.toBeNull();
  });
});
