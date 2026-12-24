/** Long enough for the browser to have read the file behind the URL. */
export const URL_RELEASE_DELAY_MS = 60_000;

/**
 * Offers `blob` as a download named `fileName`, without any request leaving
 * the device. The temporary object URL is released once: after the delay, also
 * if the screen is gone by then, or at once if starting the download fails.
 */
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  setTimeout(() => URL.revokeObjectURL(url), URL_RELEASE_DELAY_MS);
}
