## Proposal: Every stored record belongs to exactly one screen

**Guild**: Data (`client-side-persistence.md`, "Records that fail their schema on read")
**Context**: storva splits `workout_sessions` by `status`: one reader takes `in-progress`, another
`finished`. A record with any other `status` is in neither, so no screen shows it, nothing logs it
and the user can't delete it. The rule "show it explicitly" doesn't say who shows such a record.
**Proposed rule**: When several readers split one store by a field, exactly one of them takes
everything the others don't, including a missing or unknown value. It is tested with that field
missing, `null`, an object and an unknown text. The reader doesn't depend on an index that skips
such a record.
**Evidence**: storva, 2026-12-24 (`/quest-forge unreadable-session-records`; read in the code, not
reproduced).
**Generalization test**: Any Quest that stores records with a status or type field and shows them on
separate screens can lose a record this way after an import, a rollback or a renamed value.
**Status**: open
