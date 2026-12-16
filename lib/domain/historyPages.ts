/** Entries per `/history` page (history-pagination scope item 1). */
export const HISTORY_PAGE_SIZE = 20;

export const HISTORY_PAGE_MESSAGES = {
  invalid: "The page in the address isn't valid, so page 1 is shown.",
} as const;

export type HistoryPageNotice =
  { kind: "invalid" } | { kind: "tooHigh"; page: number };

export interface ResolvedHistoryPage {
  /** The page to show, from 1 to `pageCount`. */
  page: number;
  pageCount: number;
  notice: HistoryPageNotice | null;
}

/** `max(1, ceil(entries / 20))` (scope item 1). */
export function historyPageCount(entryCount: number): number {
  return Math.max(1, Math.ceil(entryCount / HISTORY_PAGE_SIZE));
}

const PAGE_NUMBER = /^[1-9][0-9]*$/;

/**
 * Chooses the page to show from every `page` value in the address and the
 * number of entries (scope item 3). Never throws, whatever the values hold.
 */
export function resolveHistoryPage(
  values: readonly string[],
  entryCount: number,
): ResolvedHistoryPage {
  const pageCount = historyPageCount(entryCount);
  if (values.length === 0) {
    return { page: 1, pageCount, notice: null };
  }
  const [value] = values;
  if (values.length > 1 || !PAGE_NUMBER.test(value)) {
    return { page: 1, pageCount, notice: { kind: "invalid" } };
  }
  // A number too large for a JavaScript number becomes a huge float or
  // `Infinity`, which is still above the last page.
  if (Number(value) > pageCount) {
    return {
      page: pageCount,
      pageCount,
      notice: { kind: "tooHigh", page: pageCount },
    };
  }
  return { page: Number(value), pageCount, notice: null };
}

/** The text of a notice, for the `role="status"` line above the list. */
export function historyPageNoticeText(notice: HistoryPageNotice): string {
  return notice.kind === "invalid"
    ? HISTORY_PAGE_MESSAGES.invalid
    : `That page doesn't exist, so page ${notice.page}, the last one, is shown.`;
}

/** The slice of the sorted list that `page` (1-based) shows. */
export function sliceHistoryPage<T>(entries: readonly T[], page: number): T[] {
  const start = (page - 1) * HISTORY_PAGE_SIZE;
  return entries.slice(start, start + HISTORY_PAGE_SIZE);
}

/** The address of a page; page 1 is `/history` (scope item 2). */
export function historyPagePath(page: number): string {
  return page <= 1 ? "/history" : `/history?page=${page}`;
}
