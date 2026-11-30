import { describe, expect, it } from "vitest";
import { storagePersistenceStateSchema } from "./storagePersistenceState";

const VALID_STATE = {
  persisted: true,
  supported: true,
  checkedAt: "2026-11-30T10:00:00.000Z",
};

describe("storagePersistenceStateSchema", () => {
  it("accepts a complete persistence check result", () => {
    expect(storagePersistenceStateSchema.parse(VALID_STATE)).toEqual(
      VALID_STATE,
    );
  });

  it("rejects a checkedAt that is not an ISO 8601 date-time", () => {
    const result = storagePersistenceStateSchema.safeParse({
      ...VALID_STATE,
      checkedAt: "30/11/2026",
    });

    expect(result.success).toBe(false);
  });

  it.each(["persisted", "supported", "checkedAt"] as const)(
    "rejects a value missing %s",
    (field) => {
      const incomplete: Record<string, unknown> = { ...VALID_STATE };
      delete incomplete[field];

      expect(storagePersistenceStateSchema.safeParse(incomplete).success).toBe(
        false,
      );
    },
  );

  it("rejects a non-boolean persisted flag", () => {
    const result = storagePersistenceStateSchema.safeParse({
      ...VALID_STATE,
      persisted: "true",
    });

    expect(result.success).toBe(false);
  });
});
