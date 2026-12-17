// A stand-in for `navigator.wakeLock` (docs/features/rest-timer-wake-lock.md):
// records each `request`, lets the test grant or reject it when it chooses,
// and returns sentinels that count `release()` and can fire `release`.

export class FakeSentinel {
  releaseCalls = 0;
  released = false;
  private listeners: (() => void)[] = [];

  addEventListener(type: string, listener: () => void) {
    if (type === "release") {
      this.listeners.push(listener);
    }
  }

  release(): Promise<void> {
    this.releaseCalls += 1;
    this.fire();
    return FakeWakeLock.releaseError
      ? Promise.reject(FakeWakeLock.releaseError)
      : Promise.resolve();
  }

  /** The browser releasing the lock on its own. */
  fire() {
    if (this.released) {
      return;
    }
    this.released = true;
    this.listeners.forEach((listener) => listener());
  }
}

interface PendingRequest {
  type: string;
  resolve: (sentinel: FakeSentinel) => void;
  reject: (error: Error) => void;
}

export class FakeWakeLock {
  static releaseError: Error | null = null;
  requests: PendingRequest[] = [];
  sentinels: FakeSentinel[] = [];
  /** `grant` and `reject` settle every request at once when set. */
  autoGrant = false;

  request = (type: string): Promise<FakeSentinel> =>
    new Promise((resolve, reject) => {
      this.requests.push({ type, resolve, reject });
      if (this.autoGrant) {
        this.grant(this.requests.length - 1);
      }
    });

  /** Grants request `index` (default: the latest) and returns its sentinel. */
  grant(index = this.requests.length - 1): FakeSentinel {
    const sentinel = new FakeSentinel();
    this.sentinels.push(sentinel);
    this.requests[index].resolve(sentinel);
    return sentinel;
  }

  reject(error: Error, index = this.requests.length - 1) {
    this.requests[index].reject(error);
  }
}

/** Installs a fake on `navigator`; returns it and a restore function. */
export function installFakeWakeLock() {
  const fake = new FakeWakeLock();
  FakeWakeLock.releaseError = null;
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: fake,
  });
  return {
    fake,
    restore: () => {
      delete (navigator as unknown as Record<string, unknown>).wakeLock;
      FakeWakeLock.releaseError = null;
    },
  };
}
