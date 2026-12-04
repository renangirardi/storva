# ADR 0006: Next.js as a static, client-only, offline app

## Status
Accepted

Moved from `docs/architecture.md` (sections 2 and 2.1), designed by Loremaster at
`/quest-embark` (Checkpoint approved) and updated since, for example by `pwa-offline-shell`,
when that file was cut to 300 lines (`/quest-adopt` upgrade to Guilds 0.1.35, 2026-12-03).

Confirmed by the developer at /quest-adopt, Loremaster Checkpoint, 2026-12-03 (moved; first approved
at /quest-embark).

## Context
The Brief needs installability, offline use and an HTTPS host, with no backend: all data is
created and stored on the device (record IDs included), every route must work in airplane
mode, and the app may make no request to another origin (criterion 8). The Architecture
Guild's default stack is Next.js (App Router) on Vercel, which assumes a server can render
pages and knows the records behind them. Here the server never does.

Options not taken:
- **A non-Next stack** (for example Vite + React as a pure SPA). It would arguably fit a
  no-backend PWA slightly better. But the Brief gives no technical reason that *forces* a
  change, and Next.js on Vercel gives installability, offline use and HTTPS.
- **Dynamic route segments** (`[id]`) for detail and edit screens. The server never knows the
  IDs, so those pages could not be prerendered or precached.
- **A strict `script-src` CSP.** It needs per-request nonces, which force dynamic rendering
  and break offline prerendering.

## Decision
Keep the Guild default stack (**no stack deviation**) and use it as a static, client-only app:
1. **Every route is static.** Detail and edit screens are static routes that read the record
   ID from the query string (for example `/exercises/edit?id=…`). `useSearchParams` sits
   behind a `<Suspense>` boundary so every page can still be prerendered at build time.
2. **Server Components render the shell. Client Components handle the data.** The root
   layout, page frames and static headings stay Server Components, rendered at build time
   (Architecture Guild, "Client vs Server Components"). Anything that reads or writes
   IndexedDB, or uses Wake Lock or Web Audio, is a browser-only API and is marked
   `"use client"`. That covers most interactive views: expected here, not "use client just
   in case".
3. **The service worker precaches every route** (how: ADR 0003) and never caches `/api/*`.
   - A new one installs in the background when the phone is online and does **not** call
     `skipWaiting()` automatically. The app shows an "Update ready, reload" prompt, never while
     a workout session is in progress: a reload must never interrupt a running workout.
   - `sw.js` is served with `Cache-Control: no-cache` (`next.config` headers) so update checks
     are not served stale.
4. **Network guard for criterion 8.** `Content-Security-Policy: connect-src 'self'` (set in
   `next.config` headers) makes the browser block any fetch, XHR or beacon to another origin.
   `next.config.ts` also sets other restrictive directives and security headers. `script-src`
   stays open (see the alternatives). The Security Guild lists CSP as out of scope, so this is
   a Quest-specific judgment call, not a Guild rule.
5. **Fallback.** If a Next.js or Serwist upgrade breaks offline navigation, collapse the app
   into a single static route (`/`) with client-side view switching. Only `/app` would change.

## Consequences
- Easier: the default stack, its Guild rules and its tooling apply unchanged.
- Easier: criterion 8 is enforced by the browser, not only by review.
- Easier: the fallback touches only `/app`; `/lib`, `/components` and the data model stay.
- Harder: offline navigation depends on Next.js's RSC request conventions, so the offline
  check (Architecture Guild, annex `offline-pwa.md`) runs again after any Next.js or Serwist
  upgrade.
- Harder: with `script-src` open, script injection is prevented mainly by rendering imported
  strings as React text, with no `dangerouslySetInnerHTML` (`docs/architecture.md`, section 6).
- Forecloses: server rendering of user data, and any route that needs the server to know a
  record.
