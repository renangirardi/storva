# Codemap

> Index of the codebase, not documentation of it: the code is the source
> of truth. Updated 2026-12-03 by Loremaster.

## Modules
| Path | Responsibility | Depends on |
|---|---|---|
| `lib/domain/` | Holds the record schemas with their pure rules | — |
| `lib/platform/` | Adapts browser APIs behind small interfaces | `lib/domain/` |
| `lib/db/` | Reads and writes the on-device database | `lib/domain/`, `lib/platform/` |
| `styles/` | Defines design tokens plus shared control styles | — |
| `hooks/` | Bridges `lib` to React | `lib/db/`, `lib/domain/`, `lib/platform/` |
| `components/` | Renders the UI | `hooks/`, `lib/db/`, `lib/domain/`, `lib/platform/`, `styles/` |
| `app/` | Defines the static routes | `components/`, `styles/`, `lib/platform/` (`sw.ts`) |
| `testing/` | Shares test helpers | `hooks/`, `lib/db/`, `lib/domain/`, `lib/platform/` |

## Entry points
- `app/layout.tsx` — root layout; mounts `components/AppShell.tsx` around every route
- `app/page.tsx` — `/`, home
- `app/exercises/page.tsx` — `/exercises`; also `new/page.tsx`, `edit/page.tsx` (`?id=`)
- `app/workouts/page.tsx` — `/workouts`; also `new/page.tsx`, `edit/page.tsx` (`?id=`)
- `app/session/page.tsx` — `/session`, the workout in progress
- `app/settings/page.tsx` — `/settings`, storage status
- `app/not-found.tsx` — any unknown path
- `app/manifest.ts` — `/manifest.webmanifest`
- `app/api/health/route.ts` — `/api/health`, for the uptime monitor
- `app/sw.ts` — service worker source, built by `serwist.config.mjs` into `public/sw.js`

## External boundaries
- `lib/db/storvaDatabase.ts` — IndexedDB schema (Dexie), opened by `openStorvaDatabase.ts`
- `hooks/useLiveQuery.ts`, `hooks/useSessionActivity.ts` — Dexie live queries
- `lib/platform/checkStoragePersistence.ts` — `navigator.storage`
- `lib/platform/createServiceWorkerUpdater.ts` — Service Worker API
- `app/sw.ts` — Cache API and same-origin fetches
