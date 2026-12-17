import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { createMuscleGroup } from "./createMuscleGroup";
import { deleteMuscleGroup } from "./deleteMuscleGroup";
import { listMuscleGroups } from "./listMuscleGroups";
import { renameMuscleGroup } from "./renameMuscleGroup";

const databases = testDatabaseFactory("storva-muscle-group-repository-test");
const T1 = new Date("2026-12-17T10:00:00.000Z");
const T2 = new Date("2026-12-17T11:00:00.000Z");

afterEach(() => databases.dispose());

async function emptyDatabase(clock = () => T1) {
  const db = databases.open(clock);
  await db.muscleGroups.clear();
  return db;
}

describe("listMuscleGroups", () => {
  it("returns the groups A-Z ignoring case", async () => {
    const db = await emptyDatabase();
    for (const name of ["chest", "Back", "Shoulders"]) {
      await createMuscleGroup(db, name);
    }

    const groups = await listMuscleGroups(db);

    expect(groups.map((group) => group.name)).toEqual([
      "Back",
      "chest",
      "Shoulders",
    ]);
  });
});

describe("createMuscleGroup", () => {
  it("stores the normalised name with an id and the clock's timestamps", async () => {
    const db = await emptyDatabase();

    const result = await createMuscleGroup(db, "  Upper   back ");

    expect(result.status).toBe("created");
    const [stored] = await db.muscleGroups.toArray();
    expect(stored).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: "Upper back",
      createdAt: T1.toISOString(),
      updatedAt: T1.toISOString(),
    });
  });

  it("reports a duplicate by name key and writes nothing", async () => {
    const db = await emptyDatabase();
    await createMuscleGroup(db, "Peito");

    expect(await createMuscleGroup(db, "  PEITO ")).toEqual({
      status: "duplicate-name",
    });
    expect(await db.muscleGroups.count()).toBe(1);
  });

  it("keeps accents distinct", async () => {
    const db = await emptyDatabase();
    await createMuscleGroup(db, "Glúteos");

    expect((await createMuscleGroup(db, "Gluteos")).status).toBe("created");
  });

  it.each(["", "   ", "a".repeat(41)])("throws for %j", async (name) => {
    const db = await emptyDatabase();

    await expect(createMuscleGroup(db, name)).rejects.toBeInstanceOf(ZodError);
    expect(await db.muscleGroups.count()).toBe(0);
  });

  it("lets only one of two concurrent equal names in", async () => {
    const db = await emptyDatabase();

    const results = await Promise.all([
      createMuscleGroup(db, "Chest"),
      createMuscleGroup(db, "chest"),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "created",
      "duplicate-name",
    ]);
  });
});

describe("renameMuscleGroup", () => {
  async function withPeitoAndCostas() {
    let now = T1;
    const db = await emptyDatabase(() => now);
    const peito = await createMuscleGroup(db, "Peito");
    await createMuscleGroup(db, "Costas");
    now = T2;
    if (peito.status !== "created") {
      throw new Error("setup");
    }
    return { db, id: peito.muscleGroup.id };
  }

  it("writes only name and updatedAt", async () => {
    const { db, id } = await withPeitoAndCostas();

    const result = await renameMuscleGroup(db, id, " Chest ");

    expect(result.status).toBe("renamed");
    expect(await db.muscleGroups.get(id)).toEqual({
      id,
      name: "Chest",
      createdAt: T1.toISOString(),
      updatedAt: T2.toISOString(),
    });
  });

  it("allows a change of casing of its own name", async () => {
    const { db, id } = await withPeitoAndCostas();

    expect((await renameMuscleGroup(db, id, "PEITO")).status).toBe("renamed");
    expect((await db.muscleGroups.get(id))?.name).toBe("PEITO");
  });

  it("writes nothing for the unchanged name", async () => {
    const { db, id } = await withPeitoAndCostas();

    await renameMuscleGroup(db, id, "Peito");

    expect((await db.muscleGroups.get(id))?.updatedAt).toBe(T1.toISOString());
  });

  it("refuses another group's name", async () => {
    const { db, id } = await withPeitoAndCostas();

    expect(await renameMuscleGroup(db, id, "costas")).toEqual({
      status: "duplicate-name",
    });
    expect((await db.muscleGroups.get(id))?.name).toBe("Peito");
  });

  it("reports an unknown id and throws for an invalid name", async () => {
    const { db, id } = await withPeitoAndCostas();

    expect(await renameMuscleGroup(db, crypto.randomUUID(), "X")).toEqual({
      status: "not-found",
    });
    await expect(renameMuscleGroup(db, id, " ")).rejects.toBeInstanceOf(
      ZodError,
    );
  });
});

describe("deleteMuscleGroup", () => {
  it("deletes an existing group and reports an unknown one", async () => {
    const db = await emptyDatabase();
    const created = await createMuscleGroup(db, "Peito");
    if (created.status !== "created") {
      throw new Error("setup");
    }

    expect(await deleteMuscleGroup(db, created.muscleGroup.id)).toEqual({
      status: "deleted",
    });
    expect(await db.muscleGroups.count()).toBe(0);
    expect(await deleteMuscleGroup(db, created.muscleGroup.id)).toEqual({
      status: "not-found",
    });
  });
});
