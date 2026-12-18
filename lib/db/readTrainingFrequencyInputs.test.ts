import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { seedWorkedExample } from "@/testing/progressFixtures";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { readTrainingFrequencyInputs } from "./readTrainingFrequencyInputs";

const databases = testDatabaseFactory("storva-read-frequency-test");

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("readTrainingFrequencyInputs (progress-dashboard criterion 2)", () => {
  it("returns the readable finished sessions, exercises and groups", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    const records = await readTrainingFrequencyInputs(db);
    expect(records.sessions.map(({ id }) => id).sort()).toEqual(
      example.finished.map(({ id }) => id).sort(),
    );
    expect(records.unreadable).toBe(1);
    expect(
      warn.mock.calls.filter((call) =>
        String(call.join(" ")).includes("Finished workout can't be read"),
      ),
    ).toHaveLength(1);
    expect(records.exercises).toHaveLength(4);
    expect(records.groups).toHaveLength(11);
    expect(records.groups.map(({ name }) => name)[0]).toBe("Abdômen (Core)");
    expect(db.verno).toBe(2);
  });

  it("rejects on a database error instead of reporting unreadable", async () => {
    const db = databases.open();
    await db.open();
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(new Error("boom"));
    await expect(readTrainingFrequencyInputs(db)).rejects.toThrow("boom");
  });
});
