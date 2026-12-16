import { createRequire } from "node:module";
import type { ReactNode } from "react";
import { vi } from "vitest";

// Load the context the way `next/link` does (CommonJS), so both share one object.
// Under vitest `next/link` resolves to the pages Link, which reads RouterContext
// (not AppRouterContext).
const { RouterContext } = createRequire(import.meta.url)(
  "next/dist/shared/lib/router-context.shared-runtime",
);

// A Link only calls `onNavigate` when a router context exists.
const router = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(async () => {}),
};

export function withRouter(children: ReactNode): ReactNode {
  return <RouterContext value={router as never}>{children}</RouterContext>;
}
