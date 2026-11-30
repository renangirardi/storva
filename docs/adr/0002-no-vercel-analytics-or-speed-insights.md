# ADR 0002: No Vercel Analytics or Speed Insights

## Status
Accepted

Confirmed by the developer at the Loremaster Checkpoint of `/quest-embark`
(deviation D4 in `docs/architecture.md`, section 9).

## Context
The Monitoring Guild's "Metrics" rule makes the scaffold install
`@vercel/analytics` and `@vercel/speed-insights` and render `<Analytics />`
and `<SpeedInsights />` in the root layout, with no stated exception.

Both components run in the browser and send usage and performance beacons at
runtime, including attempts while the device is offline. The Quest Brief
forbids that:

- Acceptance criterion 8: the app "makes none [network requests] at all while
  offline".
- The non-goal of exchanging data with other services, and the framing that
  "all data stays on the device".

The beacons target Vercel's same-origin `/_vercel/*` paths, so the
`connect-src 'self'` Content-Security-Policy would not block them. They would
still send telemetry off the device and still attempt requests offline.

## Decision
`@vercel/analytics` and `@vercel/speed-insights` are not installed, and
neither component is rendered. Production observability for storva is:

- the Monitoring Guild's `/api/health` route, polled by an external uptime
  monitor (that traffic comes from the monitor, not the app, and the service
  worker never caches the route);
- Vercel's built-in dashboard metrics for the deployment and the health
  function, which need no client code;
- client-side errors logged with `console.error` in the Guild's JSON shape,
  read only during remote-debugging sessions and never shipped anywhere.

## Consequences
- Easier: the app sends no telemetry, keeping criterion 8 and the "all data
  stays on the device" promise true without exceptions.
- Harder: there is no real-user data on traffic, Web Vitals or client-side
  errors. Regressions in client performance or runtime errors on the phone are
  only found by the developer using the app or by remote debugging.
- Forecloses, for now: any usage metrics. Adding them later needs an
  offline-safe, same-origin-only design first, and a new ADR that supersedes
  this one.
