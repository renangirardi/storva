import { describe, expect, it, vi } from "vitest";
import { checkStoragePersistence } from "./checkStoragePersistence";

const NOW = new Date("2026-11-30T10:00:00.000Z");
const CHECKED_AT = "2026-11-30T10:00:00.000Z";

function stubStorage({
  persisted,
  persist,
}: {
  persisted: () => Promise<boolean>;
  persist: () => Promise<boolean>;
}) {
  return { persisted: vi.fn(persisted), persist: vi.fn(persist) };
}

describe("checkStoragePersistence", () => {
  it("does not request persistence when storage is already persisted", async () => {
    const storage = stubStorage({
      persisted: async () => true,
      persist: async () => true,
    });

    const result = await checkStoragePersistence(storage, NOW);

    expect(result).toEqual({
      persisted: true,
      supported: true,
      checkedAt: CHECKED_AT,
    });
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it("requests persistence when it is not yet persisted and records a grant", async () => {
    const storage = stubStorage({
      persisted: async () => false,
      persist: async () => true,
    });

    const result = await checkStoragePersistence(storage, NOW);

    expect(storage.persist).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      persisted: true,
      supported: true,
      checkedAt: CHECKED_AT,
    });
  });

  it("records not persisted when the request is denied", async () => {
    const storage = stubStorage({
      persisted: async () => false,
      persist: async () => false,
    });

    expect(await checkStoragePersistence(storage, NOW)).toEqual({
      persisted: false,
      supported: true,
      checkedAt: CHECKED_AT,
    });
  });

  it("records not supported when navigator.storage is missing", async () => {
    expect(await checkStoragePersistence(undefined, NOW)).toEqual({
      persisted: false,
      supported: false,
      checkedAt: CHECKED_AT,
    });
  });

  it("records not supported when only persisted() exists", async () => {
    const storage = { persisted: vi.fn(async () => true) };

    expect(await checkStoragePersistence(storage, NOW)).toEqual({
      persisted: false,
      supported: false,
      checkedAt: CHECKED_AT,
    });
    expect(storage.persisted).not.toHaveBeenCalled();
  });

  it("records not persisted when persisted() throws", async () => {
    const storage = stubStorage({
      persisted: () => Promise.reject(new Error("SecurityError")),
      persist: async () => true,
    });

    expect(await checkStoragePersistence(storage, NOW)).toEqual({
      persisted: false,
      supported: true,
      checkedAt: CHECKED_AT,
    });
  });

  it("records not persisted when persist() throws", async () => {
    const storage = stubStorage({
      persisted: async () => false,
      persist: () => Promise.reject(new Error("SecurityError")),
    });

    expect(await checkStoragePersistence(storage, NOW)).toEqual({
      persisted: false,
      supported: true,
      checkedAt: CHECKED_AT,
    });
  });
});
