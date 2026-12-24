import { vi } from "vitest";

export interface CapturedDownload {
  fileName: string;
  url: string;
  blob: Blob;
}

/**
 * jsdom has no object URLs and downloads nothing: this stands in for both and
 * records what would have been saved. Call `restore` in `afterEach`, with
 * `vi.restoreAllMocks()`.
 */
export function spyOnDownloads() {
  const downloads: CapturedDownload[] = [];
  const blobs = new Map<string, Blob>();
  const create = vi.fn((blob: Blob) => {
    const url = `blob:storva-test/${blobs.size + 1}`;
    blobs.set(url, blob);
    return url;
  });
  const revoke = vi.fn<(url: string) => void>();
  const original = {
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL,
  };
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      const url = this.getAttribute("href") ?? "";
      const blob = blobs.get(url) as Blob;
      downloads.push({ fileName: this.download, url, blob });
    });
  const restore = () => void Object.assign(URL, original);
  return { downloads, create, revoke, click, restore };
}

/** jsdom's `Blob` has no `text()`. */
export function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

export async function downloadedJson(download: CapturedDownload) {
  return JSON.parse(await readBlob(download.blob));
}
