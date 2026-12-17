import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createScreenWakeLock,
  resetWakeLockWarning,
  warnWakeLockUnavailableOnce,
} from "./screenWakeLock";

function sentinel(overrides: Record<string, unknown> = {}) {
  const listeners: (() => void)[] = [];
  return {
    release: vi.fn(() => Promise.resolve()),
    addEventListener: (_: string, listener: () => void) =>
      listeners.push(listener),
    fire: () => listeners.forEach((listener) => listener()),
    ...overrides,
  };
}

afterEach(() => {
  resetWakeLockWarning();
  vi.restoreAllMocks();
});

describe("isSupported", () => {
  it("is false with no navigator, no wakeLock or no request function", () => {
    expect(createScreenWakeLock(() => undefined).isSupported()).toBe(false);
    expect(createScreenWakeLock(() => ({})).isSupported()).toBe(false);
    expect(createScreenWakeLock(() => ({ wakeLock: {} })).isSupported()).toBe(
      false,
    );
  });

  it("is true with a request function", () => {
    const lock = createScreenWakeLock(() => ({
      wakeLock: { request: vi.fn() },
    }));
    expect(lock.isSupported()).toBe(true);
  });
});

describe("request", () => {
  it("asks for a screen lock once and resolves to a held lock", async () => {
    const s = sentinel();
    const request = vi.fn(() => Promise.resolve(s));
    const lock = await createScreenWakeLock(() => ({
      wakeLock: { request },
    })).request();
    expect(request).toHaveBeenCalledExactlyOnceWith("screen");
    expect(lock.release).toBeTypeOf("function");
  });

  it("rejects with the browser's error, and when the call throws", async () => {
    const denied = new DOMException("no", "NotAllowedError");
    const rejecting = createScreenWakeLock(() => ({
      wakeLock: { request: () => Promise.reject(denied) },
    }));
    await expect(rejecting.request()).rejects.toBe(denied);
    const throwing = createScreenWakeLock(() => ({
      wakeLock: {
        request: () => {
          throw new Error("sync");
        },
      },
    }));
    await expect(throwing.request()).rejects.toThrow("sync");
  });
});

describe("a held lock", () => {
  async function held(s: ReturnType<typeof sentinel>) {
    return createScreenWakeLock(() => ({
      wakeLock: { request: () => Promise.resolve(s) },
    })).request();
  }

  it("releases the sentinel once, however often release is called", async () => {
    const s = sentinel();
    const lock = await held(s);
    lock.release();
    lock.release();
    expect(s.release).toHaveBeenCalledTimes(1);
  });

  it("does not surface a rejecting or throwing release", async () => {
    const rejecting = await held(
      sentinel({ release: () => Promise.reject(new Error("x")) }),
    );
    const throwing = await held(
      sentinel({
        release: () => {
          throw new Error("y");
        },
      }),
    );
    expect(() => rejecting.release()).not.toThrow();
    expect(() => throwing.release()).not.toThrow();
    await Promise.resolve();
  });

  it("calls onRelease once, on the sentinel's release event", async () => {
    const s = sentinel();
    const lock = await held(s);
    const listener = vi.fn();
    lock.onRelease(listener);
    expect(listener).not.toHaveBeenCalled();
    s.fire();
    s.fire();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("warnWakeLockUnavailableOnce", () => {
  it("writes one warn line per page load, with the error name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnWakeLockUnavailableOnce(
      "refused",
      new DOMException("", "NotAllowedError"),
    );
    warnWakeLockUnavailableOnce("unsupported");
    expect(warn).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(warn.mock.calls[0][0]));
    expect(line.message).toBe("Screen wake lock unavailable");
    expect(line.context).toEqual({
      reason: "refused",
      error: "NotAllowedError",
    });
  });
});
