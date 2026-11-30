export type RscRequestKind = "navigation" | "prefetch";

/**
 * Sorts a request by the headers the Next.js App Router client sends:
 * `RSC: 1` on every React Server Component payload request, plus
 * `Next-Router-Prefetch` / `Next-Router-Segment-Prefetch` on prefetches.
 * Prefetch responses use a per-segment format that a full navigation
 * payload cannot stand in for, so the two must not share a cache entry.
 * Returns `null` for anything that is not an RSC request.
 */
export function classifyRscRequest(
  headers: Pick<Headers, "get">,
): RscRequestKind | null {
  if (headers.get("rsc") !== "1") {
    return null;
  }
  const isPrefetch =
    headers.get("next-router-prefetch") !== null ||
    headers.get("next-router-segment-prefetch") !== null;
  return isPrefetch ? "prefetch" : "navigation";
}
