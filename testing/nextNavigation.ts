import { vi } from "vitest";

/**
 * Stand-in for `next/navigation`, which needs the App Router's context that a
 * component test does not have. Use it with
 * `vi.mock("next/navigation", () => import("@/testing/nextNavigation"))`
 * and call `resetNavigation()` in `afterEach`.
 */
export const routerPush = vi.fn();

let searchParams = new URLSearchParams();

/** The query string the screen under test sees, e.g. `"id=abc"`. */
export function setSearchParams(query: string): void {
  searchParams = new URLSearchParams(query);
}

export function resetNavigation(): void {
  routerPush.mockReset();
  searchParams = new URLSearchParams();
}

export function useRouter() {
  return { push: routerPush };
}

export function useSearchParams(): URLSearchParams {
  return searchParams;
}
