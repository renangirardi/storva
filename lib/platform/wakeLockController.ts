import type { HeldWakeLock, ScreenWakeLock } from "./screenWakeLock";

// Holds at most one screen wake lock for a caller that says when it should be
// held (docs/features/rest-timer-wake-lock.md, Scope items 3 to 6). It starts
// no timer: it acts on `sync` and `pageVisibilityChanged` only.

export interface WakeLockControllerOptions {
  adapter: ScreenWakeLock;
  /** Whether a lock should be held right now. */
  shouldHold: () => boolean;
  /** A request was rejected, or a held lock was lost while it should hold. */
  onRefused: (error?: unknown) => void;
  /** A request was granted and kept. */
  onHeld: () => void;
  /** The run is unsupported: called each time a request would be made. */
  onUnsupported: () => void;
}

export interface WakeLockController {
  /** Request or release as `shouldHold` now says. */
  sync: () => void;
  /** The page's visibility changed: clears the wait after a lost lock. */
  pageVisibilityChanged: () => void;
  /** Releases the lock; later settled requests are released at once. */
  dispose: () => void;
}

export function createWakeLockController(
  options: WakeLockControllerOptions,
): WakeLockController {
  const controller = new Controller(options);
  return {
    sync: () => controller.sync(),
    pageVisibilityChanged: () => controller.pageVisibilityChanged(),
    dispose: () => controller.dispose(),
  };
}

class Controller implements WakeLockController {
  private held: HeldWakeLock | null = null;
  private pending = false;
  private alive = true;
  // Lost while visible: wait for the next visibility change.
  private waiting = false;

  constructor(private readonly options: WakeLockControllerOptions) {}

  sync() {
    const { adapter, shouldHold, onUnsupported } = this.options;
    if (!shouldHold()) {
      this.waiting = false;
      this.releaseHeld();
    } else if (!this.held && !this.pending && !this.waiting) {
      if (adapter.isSupported()) {
        this.request();
      } else {
        onUnsupported();
      }
    }
  }

  pageVisibilityChanged() {
    this.waiting = false;
    this.sync();
  }

  dispose() {
    this.alive = false;
    this.releaseHeld();
  }

  private releaseHeld() {
    const lock = this.held;
    this.held = null;
    lock?.release();
  }

  private adopt(lock: HeldWakeLock) {
    this.held = lock;
    this.options.onHeld();
    lock.onRelease(() => {
      if (this.held !== lock) {
        return;
      }
      this.held = null;
      if (this.alive && this.options.shouldHold()) {
        this.waiting = true;
        this.options.onRefused();
      }
    });
  }

  private request() {
    this.pending = true;
    this.options.adapter.request().then(
      (lock) => {
        this.pending = false;
        if (this.alive && this.options.shouldHold()) {
          this.adopt(lock);
        } else {
          lock.release();
        }
      },
      (error: unknown) => {
        this.pending = false;
        if (this.alive && this.options.shouldHold()) {
          this.options.onRefused(error);
        }
      },
    );
  }
}
