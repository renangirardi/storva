# ADR 0007: Request persistent storage on every start, warn, and remind to export

## Status
Accepted

Decided by Loremaster at `/quest-embark` in `docs/architecture.md`, section 4.4, as the
Brief's Open question 2 asked; the developer approved it at the Loremaster Checkpoint. Moved
here when that file was cut to 300 lines (`/quest-adopt` upgrade to Guilds 0.1.35,
2026-12-03). The request and the warning are built (`pwa-offline-shell`), and so is the export
reminder (`export-reminder`), as amended below.

Confirmed by the developer at /quest-adopt, Loremaster Checkpoint, 2026-12-03 (moved; first approved
at /quest-embark).

## Context
All data lives in the browser's IndexedDB with no server copy (ADR 0001). The browser may
clear storage that is not persistent. The only protections are `navigator.storage.persist()`
and the user's own JSON exports. Chrome grants or denies `persist()` silently, based on
heuristics such as installation and engagement, and there is no prompt. Criterion 5 assumes
Chrome grants persistence to the installed PWA.

## Decision
- **On every app start**, call `navigator.storage.persisted()`. If it returns `false`, call
  `navigator.storage.persist()`. Asking on every start is free and picks up a later grant.
- **If storage is not persisted** (denied, or the API is missing):
  - Show a **persistent, non-dismissible warning** on the Settings screen and a compact
    banner on Home: "Storage is not persistent — the browser may clear your data. Export a
    backup regularly."
  - Apply the export reminder below at its stricter threshold.
- **Export reminder (applies in both cases).** It appears on Home when there are finished
  sessions newer than `lastExportAt` (or there has never been an export) and the last export
  is older than a threshold.
  - Proposed thresholds: **14 days** when storage is persisted, **3 days** when it is not.
  - The reminder is dismissible. Dismissing it snoozes it; it does not disable it.
  - It links straight to Export.
- **Structural commitment:** `meta` holds `lastExportAt` and the persistence state, and the
  reminder logic is a pure `/lib` function of (now, lastExportAt, latest finished session,
  persisted).

## Consequences
- Easier: a later grant is picked up with no user action, and Home and Settings show when the
  data is at risk.
- Left to the `export-reminder` Brief: the exact thresholds, the wording, and whether the
  reminder can be disabled entirely. These are product details.
- If Chrome does not grant persistence on the developer's device, the warning is the designed
  behaviour, but criterion 5 itself would fail. That is a product decision to raise at the
  `pwa-offline-shell` Checkpoint, not an architecture change.

## Amendment, 2026-12-24 (`export-reminder`)
Approved by the developer at the Herald Checkpoint (`docs/features/export-reminder.md`). It
settles what the Decision proposed or left to that Brief.

- **Thresholds:** as proposed, 14 days when storage is persisted and 3 days when it is not. Days
  are 24 hours, not calendar days.
- **No export ever:** no wait. The reminder shows from the first finished workout, also right
  after an import on a new phone.
- **`Later`** hides it for 3 days. Its time, `meta.exportReminderDismissedAt`, is one more input
  of the pure function.
- **No way to turn it off.**
- **Times in the future:** a last export or `Later` time after now counts as never, as does a
  missing or malformed one.
- **Latest finished session:** the readable finished session with the latest `startedAt`, so that
  the existing index serves the read; its `finishedAt` is compared.
- **Link:** it goes to Settings' Backup section (`/settings#backup`) and does not start an export.
- **Storage state not yet known** in this launch: no reminder.
