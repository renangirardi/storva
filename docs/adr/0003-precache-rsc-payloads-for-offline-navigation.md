# ADR 0003: Precache RSC payloads for offline client-side navigation

## Status
Accepted

Made by Artificer while implementing `pwa-offline-shell`. Confirmed by the
developer at the Artificer Checkpoint of `/quest-forge pwa-offline-shell`.

## Context
The `pwa-offline-shell` Feature Brief (scope item 2) requires every
prerendered route's HTML **and RSC payload** to be precached, with in-app
navigation working in airplane mode, no console errors and no failed
requests.

Serwist's configurator mode (`@serwist/next/config`) precaches each
prerendered page's HTML only. It does not precache the `.rsc` payloads that
the App Router client fetches on a client-side navigation (a `GET` to the
route with an `RSC: 1` header and an `_rsc` cache-busting parameter). Offline,
that fetch failed. Next.js then logged `Failed to fetch RSC payload ...
Falling back to browser navigation.` and fell back to a full page load, which
the precached HTML served. Navigation "worked", but it was a hard reload, with
a console error and a failed request.

The payloads cannot be precached as ordinary URLs: `/settings.rsc` is not a
public URL, and Next.js answers RSC requests based on request headers.

## Decision
The service worker (`app/sw.ts`) adds three things next to Serwist:

- **Install-time precache of each page's full RSC payload.** For every page
  URL in the precache manifest, it fetches `<route>?_rsc=` with the header
  `RSC: 1`. An empty `_rsc` is the cache-busting value Next.js expects when no
  router-state headers are sent. The responses go into a cache named after a
  fingerprint of the precache manifest (`storva-offline-shell-<hash>`), so a
  waiting worker never overwrites the active one's entries. A failed fetch
  fails the install, like a failed precache entry. Old caches are deleted on
  activate.
- **A route for RSC requests.** A navigation payload request (`RSC: 1` without
  prefetch headers) for a known page is answered from that cache first, so it
  always matches the running build. Prefetch requests
  (`Next-Router-Prefetch` / `Next-Router-Segment-Prefetch`) use a different,
  per-segment format and always go to the network. When the network fails,
  any RSC request gets an empty `204`. Next.js treats that as a prefetch miss,
  or does a silent browser navigation, instead of logging an error.
- **A not-found fallback.** `/_not-found` is fetched at install and served
  (with its 404 status) when a navigation to an unknown path fails offline.

The pure parts (request classification, page detection, cache naming) live in
`lib/platform/classifyRscRequest.ts` and
`lib/platform/buildOfflineShellManifest.ts`.

## Consequences
- Easier: Home → Settings → Home stays a client-side navigation offline, with
  no console errors and no failed requests (verified in headless Chrome with
  the server stopped and with `navigator.onLine` false). Static routes added by
  later features are covered automatically.
- Harder: the service worker depends on Next.js's RSC request conventions
  (`RSC`, `Next-Router-Prefetch`, `Next-Router-Segment-Prefetch` headers and
  the empty `_rsc` value). A Next.js major upgrade must re-run the offline
  check (Feature Brief criterion 2). If the conventions change, navigation
  degrades to the silent full-page fallback, not to a broken app.
- Not done: precaching per-segment prefetch payloads. Offline, prefetches
  miss and the navigation fetches the full payload instead. That costs a
  little latency, not correctness.
- If this approach stops working, the architecture's single-route fallback
  (section 2.1) is still the plan B, and goes through a Checkpoint.
