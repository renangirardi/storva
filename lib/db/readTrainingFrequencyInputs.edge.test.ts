import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedWorkedExample } from "@/testing/progressFixtures";
import { readTrainingFrequencyInputs } from "./readTrainingFrequencyInputs";

const databases = testDatabaseFactory("storva-read-frequency-edge-test");
let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("readTrainingFrequencyInputs edge cases (progress-dashboard criterion 2)", () => {
  it("returns empty lists and the seeded groups on an empty database", async () => {
    const records = await readTrainingFrequencyInputs(databases.open());
    expect(records).toMatchObject({
      sessions: [],
      unreadable: 0,
      exercises: [],
    });
    expect(records.groups).toHaveLength(11);
  });

  it("excludes the in-progress session and leaves malformed exercises as stored", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    await db.table(db.exercises.name).put({ id: "x", muscleGroupIds: 5 });
    const records = await readTrainingFrequencyInputs(db);
    expect(records.sessions.map(({ id }) => id)).not.toContain(
      example.inProgress.id,
    );
    expect(records.exercises).toHaveLength(5);
  });

  it("logs the unreadable finished record once across repeated reads, with paths only", async () => {
    const db = databases.open();
    await seedWorkedExample(db);
    const logged = () =>
      warn.mock.calls.filter((call) =>
        String(call.join(" ")).includes("Finished workout can't be read"),
      );
    await readTrainingFrequencyInputs(db);
    expect(logged()).toHaveLength(1);
    await readTrainingFrequencyInputs(db);
    const messages = logged();
    expect(messages).toHaveLength(1);
    expect(JSON.stringify(messages)).not.toContain("Bench");
  });
});
