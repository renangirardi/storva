export interface PrecacheEntryLike {
  url: string;
  revision?: string | null;
}

export interface OfflineShellManifest {
  /** Unique per build, so a waiting worker never overwrites the active one's entries. */
  cacheName: string;
  /** Pathnames of the prerendered pages, e.g. `/` and `/settings`. */
  routes: string[];
}

const CACHE_NAME_PREFIX = "storva-offline-shell-";

export function isOfflineShellCacheName(name: string): boolean {
  return name.startsWith(CACHE_NAME_PREFIX);
}

/** Path the not-found page is fetched from at install time. */
export const NOT_FOUND_SOURCE_PATH = "/_not-found";

// Synthetic cache keys: never requested by the app itself.
const KEY_PREFIX = "/__offline-shell";

export function rscCacheKey(route: string): string {
  return `${KEY_PREFIX}/rsc${route === "/" ? "/index" : route}`;
}

export const NOT_FOUND_CACHE_KEY = `${KEY_PREFIX}/not-found`;

/** Strips a trailing slash so `/settings/` and `/settings` share an entry. */
export function normalizeRoutePath(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/")
    ? pathname.slice(0, -1)
    : pathname;
}

function toEntry(entry: PrecacheEntryLike | string): PrecacheEntryLike {
  return typeof entry === "string" ? { url: entry } : entry;
}

/**
 * Prerendered page HTML is precached under an extension-less URL (`/`,
 * `/settings`), unlike build assets (`/_next/...`) and public files
 * (`/icons/icon-192.png`). That is how the pages are told apart here.
 */
function isPageUrl(url: string): boolean {
  if (!url.startsWith("/") || url.startsWith("/_next/")) {
    return false;
  }
  const lastSegment = url.slice(url.lastIndexOf("/") + 1);
  return !lastSegment.includes(".");
}

// FNV-1a: a short, stable fingerprint is all a cache name needs.
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function buildOfflineShellManifest(
  entries: readonly (PrecacheEntryLike | string)[],
): OfflineShellManifest {
  const normalized = entries.map(toEntry);
  const routes = [
    ...new Set(
      normalized
        .map((entry) => entry.url)
        .filter(isPageUrl)
        .map(normalizeRoutePath),
    ),
  ].sort();
  const signature = normalized
    .map((entry) => `${entry.url}@${entry.revision ?? ""}`)
    .sort()
    .join("|");
  return {
    cacheName: `${CACHE_NAME_PREFIX}${fingerprint(signature)}`,
    routes,
  };
}
