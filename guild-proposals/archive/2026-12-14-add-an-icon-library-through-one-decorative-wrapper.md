## Proposal: Add an icon library through one decorative wrapper
- **Guild**: UX/Frontend, "Accessibility baseline (WCAG AA)"; Security, "Dependencies"
- **Logged by**: Herald, `/quest-forge ui-icons-navigation` (storva)
- **Gap**: No Guild says how an icon library enters an app. Without a rule, icons get
  imported ad hoc, can leak accessible names into tested labels, and a barrel or dynamic
  import can bloat the bundle a PWA precaches.
- **Proposed rule**: An icon library is imported in exactly one wrapper component. The
  wrapper takes a closed union of role names, renders `aria-hidden` by default, and uses
  named imports only. A test enforces the import boundary, and the PR records the bundle
  delta against a stated budget.
- **Evidence**: storva `docs/features/ui-icons-navigation.md`, Scope 2, criteria 1, 2, 5.
- **Generalization test**: Yes. Any web UI Quest that adopts an icon library.
- **Status**: accepted in part — guildhall 0.1.51 (2026-12-20). UX/Frontend "Icons":
  `aria-hidden`, name on the control, one wrapper with named imports. Not adopted: the closed
  role union, the import test and the per-PR bundle figure (size budget stays with the
  Architecture Guild).
