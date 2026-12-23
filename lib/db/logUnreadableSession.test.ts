import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

/** A fresh copy of the module, as a new page load would have. */
async function newAppRun() {
  vi.resetModules();
  return (await import("./logUnreadableSession")).logUnreadableSession;
}

describe("logUnreadableSession (criterion 24f)", () => {
  it("writes one warn line with the schema paths only", async () => {
    const log = await newAppRun();

    log("SECRET-ID", ["startedAt", "exercises.0.sets"]);

    expect(console.warn).toHaveBeenCalledTimes(1);
    const line = String(vi.mocked(console.warn).mock.calls[0][0]);
    expect(JSON.parse(line)).toEqual({
      timestamp: expect.any(String),
      level: "warn",
      message: "Workout in progress can't be read",
      context: { issuePaths: ["startedAt", "exercises.0.sets"] },
    });
    expect(line).not.toContain("SECRET");
  });

  it("logs a record once per run, even when its issues change", async () => {
    const log = await newAppRun();

    log("s1", ["startedAt"]);
    log("s1", ["workoutName"]);

    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("logs each record, telling the number 5 from the string 5", async () => {
    const log = await newAppRun();

    log(5, []);
    log("5", []);

    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it("logs the record again in the next app run", async () => {
    (await newAppRun())("s1", []);
    (await newAppRun())("s1", []);

    expect(console.warn).toHaveBeenCalledTimes(2);
  });
});

describe("logUnreadableSession for finished records (workout-history scope 6)", () => {
  it("says the finished workout can't be read, with schema paths only", async () => {
    const log = await newAppRun();

    log("SECRET-ID", ["exercises"], "finished");

    const line = String(vi.mocked(console.warn).mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({
      level: "warn",
      message: "Finished workout can't be read",
      context: { issuePaths: ["exercises"] },
    });
    expect(line).not.toContain("SECRET");
  });

  it("logs a finished record once per run", async () => {
    const log = await newAppRun();

    log("s1", ["exercises"], "finished");
    log("s1", ["startedAt"], "finished");

    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});

describe("logUnreadableSession for exercises (unreadable-exercise-at-finish scope 6)", () => {
  it("logs an exercise once per run, apart from a session with the same key", async () => {
    const log = await newAppRun();

    log("s1", ["measurement"], "exercise");
    log("s1", ["name"], "exercise");
    log("s1", ["startedAt"]);

    const messages = vi
      .mocked(console.warn)
      .mock.calls.map((call) => JSON.parse(String(call[0])).message);
    expect(messages).toEqual([
      "Exercise can't be read",
      "Workout in progress can't be read",
    ]);
  });
});
