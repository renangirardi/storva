import { describe, expect, it, vi } from "vitest";
import type { HeldWakeLock, ScreenWakeLock } from "./screenWakeLock";
import { createWakeLockController } from "./wakeLockController";

// rest-timer-wake-lock, Scope items 3 to 6: the controller alone, with a fake
// adapter (the only boundary) and a hand-driven `shouldHold`.

class FakeLock implements HeldWakeLock {
  releases = 0;
  private listeners: (() => void)[] = [];
  release = () => {
    this.releases += 1;
  };
  onRelease = (listener: () => void) => {
    this.listeners.push(listener);
  };
  /** The browser releasing the lock on its own. */
  lose() {
    this.listeners.forEach((listener) => listener());
  }
}

function setUp({ supported = true } = {}) {
  const settle: {
    resolve: (lock: FakeLock) => void;
    reject: (error: unknown) => void;
  }[] = [];
  const adapter: ScreenWakeLock = {
    isSupported: () => supported,
    request: () =>
      new Promise<HeldWakeLock>((resolve, reject) => {
        settle.push({ resolve, reject });
      }),
  };
  const state = { hold: true };
  const onRefused = vi.fn();
  const onHeld = vi.fn();
  const onUnsupported = vi.fn();
  const controller = createWakeLockController({
    adapter,
    shouldHold: () => state.hold,
    onRefused,
    onHeld,
    onUnsupported,
  });
  const grant = async (index = settle.length - 1) => {
    const lock = new FakeLock();
    settle[index].resolve(lock);
    await Promise.resolve();
    return lock;
  };
  const reject = async (error: unknown, index = settle.length - 1) => {
    settle[index].reject(error);
    await Promise.resolve();
  };
  return {
    controller,
    state,
    settle,
    grant,
    reject,
    onRefused,
    onHeld,
    onUnsupported,
  };
}

describe("a single lock", () => {
  it("requests once and keeps the granted lock across further syncs", async () => {
    const t = setUp();
    t.controller.sync();
    const lock = await t.grant();
    t.controller.sync();
    t.controller.pageVisibilityChanged();
    expect(t.settle).toHaveLength(1);
    expect(t.onHeld).toHaveBeenCalledTimes(1);
    expect(lock.releases).toBe(0);
  });

  it("releases the held lock once when it should no longer be held", async () => {
    const t = setUp();
    t.controller.sync();
    const lock = await t.grant();
    t.state.hold = false;
    t.controller.sync();
    t.controller.sync();
    expect(lock.releases).toBe(1);
  });

  it("requests nothing when it should not hold", () => {
    const t = setUp();
    t.state.hold = false;
    t.controller.sync();
    expect(t.settle).toHaveLength(0);
  });
});

describe("a single pending request", () => {
  it("makes no second request while one is pending", () => {
    const t = setUp();
    t.controller.sync();
    t.controller.sync();
    t.controller.pageVisibilityChanged();
    expect(t.settle).toHaveLength(1);
  });

  it("keeps a late grant when it should still be held", async () => {
    const t = setUp();
    t.controller.sync();
    t.state.hold = false;
    t.controller.sync();
    t.state.hold = true;
    t.controller.sync();
    const lock = await t.grant();
    expect(t.settle).toHaveLength(1);
    expect(lock.releases).toBe(0);
  });
});

describe("a late grant", () => {
  it("is released at once when it should no longer be held", async () => {
    const t = setUp();
    t.controller.sync();
    t.state.hold = false;
    t.controller.sync();
    const lock = await t.grant();
    expect(lock.releases).toBe(1);
    expect(t.onHeld).not.toHaveBeenCalled();
  });

  it("is released at once after dispose", async () => {
    const t = setUp();
    t.controller.sync();
    t.controller.dispose();
    const lock = await t.grant();
    expect(lock.releases).toBe(1);
  });

  it("requests again afterwards, since nothing is pending or held", async () => {
    const t = setUp();
    t.controller.sync();
    t.state.hold = false;
    await t.grant();
    t.state.hold = true;
    t.controller.sync();
    expect(t.settle).toHaveLength(2);
  });
});

describe("a refused request", () => {
  it("reports the error when it should still be held", async () => {
    const t = setUp();
    const error = new DOMException("no", "NotAllowedError");
    t.controller.sync();
    await t.reject(error);
    expect(t.onRefused).toHaveBeenCalledWith(error);
  });

  it("reports nothing when it should no longer be held, or after dispose", async () => {
    const t = setUp();
    t.controller.sync();
    t.state.hold = false;
    await t.reject(new Error("late"));
    const u = setUp();
    u.controller.sync();
    u.controller.dispose();
    await u.reject(new Error("late"));
    expect(t.onRefused).not.toHaveBeenCalled();
    expect(u.onRefused).not.toHaveBeenCalled();
  });

  it("may request again on the next sync, since no wait follows a rejection", async () => {
    const t = setUp();
    t.controller.sync();
    await t.reject(new Error("no"));
    t.controller.sync();
    expect(t.settle).toHaveLength(2);
  });
});

describe("a lock lost while it should be held", () => {
  it("reports a refusal and waits for the next visibility change", async () => {
    const t = setUp();
    t.controller.sync();
    const lock = await t.grant();
    lock.lose();
    expect(t.onRefused).toHaveBeenCalledTimes(1);
    t.controller.sync();
    t.controller.sync();
    expect(t.settle).toHaveLength(1);
    t.controller.pageVisibilityChanged();
    expect(t.settle).toHaveLength(2);
  });

  it("is silent when the page is hidden at the time", async () => {
    const t = setUp();
    t.controller.sync();
    const lock = await t.grant();
    t.state.hold = false;
    lock.lose();
    expect(t.onRefused).not.toHaveBeenCalled();
  });

  it("is ignored when the controller already released that lock", async () => {
    const t = setUp();
    t.controller.sync();
    const lock = await t.grant();
    t.state.hold = false;
    t.controller.sync();
    t.state.hold = true;
    lock.lose();
    expect(t.onRefused).not.toHaveBeenCalled();
    expect(t.settle).toHaveLength(1);
  });

  it("ends the wait when the run stops", async () => {
    const t = setUp();
    t.controller.sync();
    (await t.grant()).lose();
    t.state.hold = false;
    t.controller.sync();
    t.state.hold = true;
    t.controller.sync();
    expect(t.settle).toHaveLength(2);
  });
});

describe("dispose", () => {
  it("releases the held lock and stops reporting a later loss", async () => {
    const t = setUp();
    t.controller.sync();
    const lock = await t.grant();
    t.controller.dispose();
    lock.lose();
    expect(lock.releases).toBe(1);
    expect(t.onRefused).not.toHaveBeenCalled();
  });

  it("is safe with nothing held, and twice", () => {
    const t = setUp();
    t.controller.dispose();
    t.controller.dispose();
    expect(t.settle).toHaveLength(0);
  });
});

describe("an unsupported browser", () => {
  it("reports it each time a request would be made, and requests nothing", () => {
    const t = setUp({ supported: false });
    t.controller.sync();
    t.controller.sync();
    expect(t.onUnsupported).toHaveBeenCalledTimes(2);
    expect(t.settle).toHaveLength(0);
  });
});
