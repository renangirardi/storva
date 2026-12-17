import { describe, expect, it } from "vitest";
import { nameKey } from "./nameKey";
import {
  DEFAULT_MUSCLE_GROUP_NAMES,
  muscleGroupSchema,
  MUSCLE_GROUP_MESSAGES,
} from "./muscleGroup";

const NOW = "2026-12-17T10:00:00.000Z";

function record(name: string) {
  return {
    id: crypto.randomUUID(),
    name,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

describe("muscleGroupSchema", () => {
  it("accepts a valid record", () => {
    expect(muscleGroupSchema.safeParse(record("Peito")).success).toBe(true);
  });

  it("normalises the name", () => {
    const parsed = muscleGroupSchema.parse(record("  Posterior   de Coxa "));

    expect(parsed.name).toBe("Posterior de Coxa");
  });

  it("accepts 40 characters and refuses 41, counting code points", () => {
    expect(muscleGroupSchema.safeParse(record("a".repeat(40))).success).toBe(
      true,
    );
    expect(muscleGroupSchema.safeParse(record("😀".repeat(40))).success).toBe(
      true,
    );
    const tooLong = muscleGroupSchema.safeParse(record("a".repeat(41)));
    expect(tooLong.error?.issues[0].message).toBe(
      MUSCLE_GROUP_MESSAGES.nameTooLong,
    );
  });

  it.each(["", "   "])("refuses the empty name %j", (name) => {
    const result = muscleGroupSchema.safeParse(record(name));

    expect(result.error?.issues[0].message).toBe(
      MUSCLE_GROUP_MESSAGES.nameRequired,
    );
  });

  it("refuses a non-UUID id and a bad timestamp", () => {
    expect(
      muscleGroupSchema.safeParse({ ...record("Peito"), id: "x" }).success,
    ).toBe(false);
    expect(
      muscleGroupSchema.safeParse({ ...record("Peito"), createdAt: "now" })
        .success,
    ).toBe(false);
  });
});

describe("DEFAULT_MUSCLE_GROUP_NAMES", () => {
  it("lists the eleven names as written, each valid and unique", () => {
    expect(DEFAULT_MUSCLE_GROUP_NAMES).toEqual([
      "Peito",
      "Costas",
      "Ombros",
      "Bíceps",
      "Tríceps",
      "Antebraço",
      "Quadríceps",
      "Posterior de Coxa",
      "Glúteos",
      "Panturrilha",
      "Abdômen (Core)",
    ]);
    for (const name of DEFAULT_MUSCLE_GROUP_NAMES) {
      expect(muscleGroupSchema.parse(record(name)).name).toBe(name);
    }
    expect(new Set(DEFAULT_MUSCLE_GROUP_NAMES.map(nameKey)).size).toBe(11);
  });
});
