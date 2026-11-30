import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { classifyDatabaseOpenError } from "./classifyDatabaseOpenError";

function domError(name: string): DOMException {
  return new DOMException(`${name} raised by IndexedDB`, name);
}

describe("classifyDatabaseOpenError", () => {
  it("treats a bare VersionError as a database newer than the code", () => {
    expect(classifyDatabaseOpenError(domError("VersionError"))).toEqual({
      status: "newer-version",
    });
  });

  it("treats a VersionError wrapped in Dexie's OpenFailedError as newer-version", () => {
    const wrapped = new Dexie.OpenFailedError(domError("VersionError"));

    expect(classifyDatabaseOpenError(wrapped)).toEqual({
      status: "newer-version",
    });
  });

  it("reports the inner error name of a wrapped open failure", () => {
    const wrapped = new Dexie.OpenFailedError(domError("QuotaExceededError"));

    expect(classifyDatabaseOpenError(wrapped)).toEqual({
      status: "failed",
      errorName: "QuotaExceededError",
    });
  });

  it("reports OpenFailedError itself when it carries no inner error", () => {
    const wrapped = new Dexie.OpenFailedError("Could not open");

    expect(classifyDatabaseOpenError(wrapped)).toEqual({
      status: "failed",
      errorName: "OpenFailedError",
    });
  });

  it("reports the name of any other error", () => {
    expect(classifyDatabaseOpenError(domError("InvalidStateError"))).toEqual({
      status: "failed",
      errorName: "InvalidStateError",
    });
  });

  it.each([
    ["a thrown string", "boom"],
    ["null", null],
    ["undefined", undefined],
    ["an object with an empty name", { name: "" }],
    ["an object with a non-string name", { name: 42 }],
  ])("falls back to the name Error for %s", (_label, thrown) => {
    expect(classifyDatabaseOpenError(thrown)).toEqual({
      status: "failed",
      errorName: "Error",
    });
  });
});
