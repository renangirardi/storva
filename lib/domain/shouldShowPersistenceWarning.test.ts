import { describe, expect, it } from "vitest";
import { shouldShowPersistenceWarning } from "./shouldShowPersistenceWarning";

const CHECKED_AT = "2026-11-30T10:00:00.000Z";

describe("shouldShowPersistenceWarning", () => {
  it("hides the warning while this launch's check has not finished", () => {
    expect(shouldShowPersistenceWarning(null)).toBe(false);
  });

  it("hides the warning when storage is persisted", () => {
    expect(
      shouldShowPersistenceWarning({
        persisted: true,
        supported: true,
        checkedAt: CHECKED_AT,
      }),
    ).toBe(false);
  });

  it("shows the warning when persistence was denied", () => {
    expect(
      shouldShowPersistenceWarning({
        persisted: false,
        supported: true,
        checkedAt: CHECKED_AT,
      }),
    ).toBe(true);
  });

  it("shows the warning when the storage API is not supported", () => {
    expect(
      shouldShowPersistenceWarning({
        persisted: false,
        supported: false,
        checkedAt: CHECKED_AT,
      }),
    ).toBe(true);
  });
});
