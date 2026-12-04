# Accessibility

storva follows the UX/Frontend Guild's "Accessibility baseline (WCAG AA)".
This file does not restate that baseline. It records how the baseline was
checked for this Quest.

## How it is checked
- **Lint**: `eslint-plugin-jsx-a11y` rules promoted to errors in
  `eslint.config.mjs` (runs in the CI Lint job).
- **Component tests**: `vitest-axe` assertions (`toHaveNoViolations`) in
  component test files. jsdom cannot compute colour contrast, so contrast is
  covered by the token pairs below and by Lighthouse.
- **Lighthouse CI**: Accessibility category, minimum score 90, against each
  pull request's Vercel preview, starting once the project is linked to Vercel
  (`.github/workflows/accessibility.yml`, threshold in `lighthouserc.cjs`).
  Keeping each run's report as the `lighthouse-report` workflow artifact is
  configured but not verified.

## Lighthouse Accessibility score history
| Date | Pull request / commit | Score | Notes |
|---|---|---|---|
| - | - | - | No preview deployment audited yet. |

## Token contrast notes
- `colors.border` on `colors.background` is about 1.7:1, below the 3:1
  non-text floor (Guild known gap). Do not rely on a border alone to mark a
  component boundary.

## Manual screen-reader / keyboard spot checks
| Date | Pattern tested | Tool | Outcome |
|---|---|---|---|
| - | Update banner (`pwa-offline-shell`) | - | PENDING: no manual check done yet. |
| - | Blocking message (`pwa-offline-shell`) | - | PENDING: no manual check done yet. |
| - | Confirmation dialog (`exercise-management`) | - | PENDING: no manual check done yet. |
| - | Exercise picker (`workout-management`) | - | PENDING: no manual check done yet. |
| - | Move-button reordering (`workout-management`) | - | PENDING: no manual check done yet. |
| - | `Sets` stepper (`workout-management`) | - | PENDING: no manual check done yet. |
| - | Set row: fields plus `Done` (`workout-session`) | - | PENDING: no manual check done yet. |
| - | `Add set` / `Remove last set` (`workout-session`) | - | PENDING: no manual check done yet. |
| - | Home in-progress section, and focus after `Discard` (`workout-session`) | - | PENDING: no manual check done yet. |
| - | Section for a workout in progress that can't be read, and its dialog (`workout-session`, criterion 24l) | - | PENDING: no manual check done yet. |
