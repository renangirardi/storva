import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seededGroupId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { createMuscleGroup } from "./createMuscleGroup";
import { findMissingMuscleGroupIds } from "./findMissingMuscleGroupIds";
import { listMuscleGroups, readMuscleGroupLibrary } from "./listMuscleGroups";
import { renameMuscleGroup } from "./renameMuscleGroup";

// unreadable-muscle-group-records scope items 2, 6 and 7, on the database.
const databases = testDatabaseFactory("storva-list-unreadable-groups-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function damagedPeito(damage: Record<string, unknown>) {
  const db = databases.open();
  const id = await seededGroupId(db);
  const record = { ...(await db.muscleGroups.get(id))!, ...damage };
  await db.table(db.muscleGroups.name).put(record);
  return { db, id, stored: await db.muscleGroups.get(id) };
}

describe("reading muscle groups beside an unreadable one", () => {
  it("returns the other ten A-Z and the damaged one apart", async () => {
    const { db, id } = await damagedPeito({ name: null });

    const library = await readMuscleGroupLibrary(db);

    expect(library.readable).toHaveLength(10);
    expect(library.readable[0].name).toBe("Abdômen (Core)");
    expect(library.unreadable).toEqual([{ key: id, name: undefined }]);
    expect(await listMuscleGroups(db)).toEqual(library.readable);
  });

  it("rejects on a database error, reporting nothing unreadable", async () => {
    const db = databases.open();
    await db.open();
    vi.spyOn(db.muscleGroups, "toArray").mockRejectedValue(new Error("boom"));

    await expect(readMuscleGroupLibrary(db)).rejects.toThrow("boom");
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe("writes beside an unreadable group", () => {
  it("counts an unreadable or absent id as missing", async () => {
    const { db, id } = await damagedPeito({ createdAt: "yesterday" });
    const costas = await seededGroupId(db, "Costas");

    const missing = await findMissingMuscleGroupIds(db, [id, costas, "gone"]);

    expect(missing).toEqual([id, "gone"]);
  });

  it("lets an unreadable group reserve no name on add", async () => {
    const { db, stored, id } = await damagedPeito({ createdAt: "yesterday" });

    const result = await createMuscleGroup(db, "Peito");

    expect(result.status).toBe("created");
    expect(await db.muscleGroups.get(id)).toEqual(stored);
  });

  it.each(["Chest", "Peito"])(
    "writes nothing when an unreadable group is saved as %s",
    async (name) => {
      const { db, id, stored } = await damagedPeito({
        createdAt: "yesterday",
      });

      const result = await renameMuscleGroup(db, id, name);

      expect(result).toEqual({ status: "unreadable" });
      expect(await db.muscleGroups.get(id)).toEqual(stored);
    },
  );
});
