import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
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
    ...defaultCache,
  ],
});

serwist.addEventListeners();
