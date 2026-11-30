import { describe, expect, it } from "vitest";
import { persistenceStatus } from "./persistenceStatus";

const CHECKED_AT = "2026-11-30T10:00:00.000Z";

describe("persistenceStatus", () => {
  it("reports granted when storage is persisted", () => {
    expect(
      persistenceStatus({
        persisted: true,
        supported: true,
        checkedAt: CHECKED_AT,
      }),
    ).toBe("granted");
  });

  it("reports not-granted when the API exists but persistence was denied", () => {
    expect(
      persistenceStatus({
        persisted: false,
        supported: true,
        checkedAt: CHECKED_AT,
      }),
    ).toBe("not-granted");
  });

  it("reports not-supported when the API is missing", () => {
    expect(
      persistenceStatus({
        persisted: false,
        supported: false,
        checkedAt: CHECKED_AT,
      }),
    ).toBe("not-supported");
  });
});
