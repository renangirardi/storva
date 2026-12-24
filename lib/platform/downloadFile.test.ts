import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readBlob, spyOnDownloads } from "@/testing/downloadSpy";
import { downloadFile, URL_RELEASE_DELAY_MS } from "./downloadFile";

let spy: ReturnType<typeof spyOnDownloads>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  spy = spyOnDownloads();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  spy.restore();
});

const blob = () => new Blob(["{}"], { type: "application/json" });

describe("downloadFile", () => {
  it("offers the blob under the file name, with no request", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");

    downloadFile(blob(), "a.json");

    expect(spy.downloads).toHaveLength(1);
    expect(spy.downloads[0].fileName).toBe("a.json");
    expect(spy.downloads[0].url).toMatch(/^blob:/);
    vi.useRealTimers();
    expect(await readBlob(spy.downloads[0].blob)).toBe("{}");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("releases the URL once, 60 seconds after the start and not before", () => {
    downloadFile(blob(), "a.json");

    vi.advanceTimersByTime(59_999);
    expect(spy.revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    vi.advanceTimersByTime(10 * URL_RELEASE_DELAY_MS);

    expect(spy.revoke.mock.calls).toEqual([[spy.downloads[0].url]]);
  });

  it("releases the URL at once, and only once, when starting fails", () => {
    spy.click.mockImplementation(() => {
      throw new TypeError("blocked");
    });

    expect(() => downloadFile(blob(), "a.json")).toThrow("blocked");
    expect(spy.revoke).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(URL_RELEASE_DELAY_MS);
    expect(spy.revoke).toHaveBeenCalledTimes(1);
  });

  it("starts nothing when no URL can be created", () => {
    spy.create.mockImplementation(() => {
      throw new TypeError("no URL");
    });

    expect(() => downloadFile(blob(), "a.json")).toThrow("no URL");
    expect(spy.click).not.toHaveBeenCalled();
    expect(spy.revoke).not.toHaveBeenCalled();
  });
});
