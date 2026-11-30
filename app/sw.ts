import { defaultCache } from "@serwist/next/worker";
import type {
  PrecacheEntry,
  RouteHandlerCallbackOptions,
  SerwistGlobalConfig,
} from "serwist";
import { NetworkOnly, Serwist } from "serwist";
import {
  buildOfflineShellManifest,
  isOfflineShellCacheName,
  normalizeRoutePath,
  NOT_FOUND_CACHE_KEY,
  NOT_FOUND_SOURCE_PATH,
  rscCacheKey,
} from "@/lib/platform/buildOfflineShellManifest";
import { classifyRscRequest } from "@/lib/platform/classifyRscRequest";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const precacheEntries = self.__SW_MANIFEST ?? [];
const offlineShell = buildOfflineShellManifest(precacheEntries);
const offlineRoutes = new Set(offlineShell.routes);

const RSC_CONTENT_TYPE = "text/x-component";

// A Response read back from the Cache API keeps its original URL and
// `redirected` flag, and Next.js derives the page URL from those. A fresh
// Response carries neither, so the page keeps the URL it asked for.
async function detach(response: Response): Promise<Response> {
  return new Response(await response.blob(), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/**
 * Serwist's configurator precaches each page's HTML, but not the RSC payload
 * that client-side navigation fetches. The full payload is fetched here with
 * the `RSC` header, alongside the HTML in the same install, so both always
 * come from the same build. An empty `_rsc` is the cache-busting value Next.js
 * expects for a request with no router-state headers. Any failure fails the
 * install, so a half-cached shell is never served.
 */
async function precacheOfflineShell(): Promise<void> {
  const cache = await caches.open(offlineShell.cacheName);

  await Promise.all(
    offlineShell.routes.map(async (route) => {
      const response = await fetch(`${route}?_rsc=`, {
        headers: { RSC: "1" },
        cache: "no-store",
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.startsWith(RSC_CONTENT_TYPE)) {
        throw new Error(`Cannot precache the RSC payload of ${route}`);
      }
      await cache.put(rscCacheKey(route), await detach(response));
    }),
  );

  // Every unknown path renders the not-found page, with a 404 status.
  const notFound = await fetch(NOT_FOUND_SOURCE_PATH, { cache: "no-store" });
  const contentType = notFound.headers.get("content-type") ?? "";
  if (!contentType.startsWith("text/html")) {
    throw new Error("Cannot precache the not-found page");
  }
  await cache.put(NOT_FOUND_CACHE_KEY, await detach(notFound));
}

async function deleteOutdatedOfflineShells(): Promise<void> {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter(
        (name) =>
          isOfflineShellCacheName(name) && name !== offlineShell.cacheName,
      )
      .map((name) => caches.delete(name)),
  );
}

async function matchOfflineShell(key: string): Promise<Response | undefined> {
  const cache = await caches.open(offlineShell.cacheName);
  return cache.match(key, { ignoreVary: true });
}

// A 204 is neither a network error nor a Flight response: Next.js treats it
// as a prefetch miss, or falls back to a browser navigation (which the
// precache then serves), without logging an error.
function emptyResponse(): Response {
  return new Response(null, { status: 204 });
}

async function handleRscRequest({
  request,
  url,
}: RouteHandlerCallbackOptions): Promise<Response> {
  const route = normalizeRoutePath(url.pathname);
  if (
    classifyRscRequest(request.headers) === "navigation" &&
    offlineRoutes.has(route)
  ) {
    const cached = await matchOfflineShell(rscCacheKey(route));
    if (cached) {
      return cached;
    }
  }
  try {
    return await fetch(request);
  } catch {
    return emptyResponse();
  }
}

async function handleUnknownNavigation({
  request,
}: RouteHandlerCallbackOptions): Promise<Response> {
  try {
    return await fetch(request);
  } catch (error) {
    const notFound = await matchOfflineShell(NOT_FOUND_CACHE_KEY);
    if (notFound) {
      return notFound;
    }
    throw error;
  }
}

const serwist = new Serwist({
  precacheEntries,
  precacheOptions: {
    // Detail screens are static routes that take the record ID from the query
    // string (`/exercises/edit?id=...`), so a navigation must still match the
    // precached HTML whatever its query. `_rsc` is kept so RSC payload fetches
    // never receive precached HTML.
    ignoreURLParametersMatching: [/^(?!_rsc$).+$/],
  },
  // Never activate a new version on its own: a reload must not interrupt a
  // running workout. The app decides when to apply an update.
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    {
      // /api/health exists for the external uptime monitor and must always
      // reflect the live server, never a cached answer.
      matcher: ({ sameOrigin, url }) =>
        sameOrigin && url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ request, sameOrigin }) =>
        sameOrigin && classifyRscRequest(request.headers) !== null,
      handler: handleRscRequest,
    },
    {
      // Precached pages never get here: the precache route answers first.
      matcher: ({ request, sameOrigin }) =>
        sameOrigin && request.mode === "navigate",
      handler: handleUnknownNavigation,
    },
    ...defaultCache,
  ],
});

self.addEventListener("install", (event) => {
  event.waitUntil(precacheOfflineShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(deleteOutdatedOfflineShells());
});

serwist.addEventListeners();
