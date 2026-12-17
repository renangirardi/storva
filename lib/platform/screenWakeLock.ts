import { logEvent } from "./logEvent";

// The rest timer's screen wake lock (docs/features/rest-timer-wake-lock.md;
// ADR 0009): a thin adapter over `navigator.wakeLock`. It reads `navigator`
// at call time, never at module load, because the page is prerendered.

export interface HeldWakeLock {
  /** Safe to call more than once; never throws or rejects. */
  release: () => void;
  /** Calls `listener` once, when the lock is released for any reason. */
  onRelease: (listener: () => void) => void;
}

export interface ScreenWakeLock {
  isSupported: () => boolean;
  /** Resolves to a held lock, or rejects with the browser's error. */
  request: () => Promise<HeldWakeLock>;
}

interface Sentinel {
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
}

interface WakeLockApi {
  request: (type: "screen") => Promise<Sentinel>;
}

type NavigatorLike = { wakeLock?: Partial<WakeLockApi> } | undefined;

function holdSentinel(sentinel: Sentinel): HeldWakeLock {
  let released = false;
  return {
    release: () => {
      if (released) {
        return;
      }
      released = true;
      try {
        void Promise.resolve(sentinel.release()).catch(() => {});
      } catch {
        // A lock that cannot be released is already gone.
      }
    },
    onRelease: (listener) => {
      let called = false;
      sentinel.addEventListener("release", () => {
        if (!called) {
          called = true;
          listener();
        }
      });
    },
  };
}

export function createScreenWakeLock(
  getNavigator: () => NavigatorLike = () =>
    typeof navigator === "undefined" ? undefined : navigator,
): ScreenWakeLock {
  const api = (): Partial<WakeLockApi> | undefined => getNavigator()?.wakeLock;
  return {
    isSupported: () => typeof api()?.request === "function",
    request: async () => {
      const wakeLock = api() as WakeLockApi;
      return holdSentinel(await wakeLock.request("screen"));
    },
  };
}

function errorName(error: unknown): string | undefined {
  const name = (error as { name?: unknown } | null | undefined)?.name;
  return typeof name === "string" ? name : undefined;
}

let warned = false;

/** One warn line per page load, whatever the number of runs. */
export function warnWakeLockUnavailableOnce(
  reason: "unsupported" | "refused",
  error?: unknown,
) {
  if (warned) {
    return;
  }
  warned = true;
  logEvent("warn", "Screen wake lock unavailable", {
    reason,
    error: errorName(error),
  });
}

/** For tests: a fresh page load. */
export function resetWakeLockWarning() {
  warned = false;
}
