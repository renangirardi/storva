import { describe, expect, it } from "vitest";
import { isSameRecordKey, recordKeyId } from "./recordKeyId";

function bytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

describe("recordKeyId", () => {
  it.each<[string, IDBValidKey, IDBValidKey]>([
    ["the number 5 and the string 5", 5, "5"],
    ["a date and its timestamp", new Date(5), 5],
    ["two dates", new Date(5), new Date(6)],
    ["an array and its only item", ["a"], "a"],
    ["arrays whose items differ in type", [5], ["5"]],
    ["an array and the same items joined", ["a", "b"], ["a,b"]],
    ["an empty array and an empty string", [], ""],
    ["nested arrays", [["a"], "b"], ["a", ["b"]]],
    ["two binary keys", bytes(1, 2), bytes(12)],
    ["a binary key and its text", bytes(1, 2), "1,2"],
    ["a string that looks like a number key", "number:5", 5],
  ])("tells apart %s", (_label, first, second) => {
    expect(recordKeyId(first)).not.toBe(recordKeyId(second));
  });

  it.each<[string, IDBValidKey, IDBValidKey]>([
    ["strings", "s1", "s1"],
    ["numbers", 5, 5],
    ["dates", new Date(5), new Date(5)],
    ["arrays", ["a", 5], ["a", 5]],
    ["binary keys", bytes(1, 2), bytes(1, 2)],
    ["binary keys and views", bytes(1, 2), new Uint8Array([1, 2])],
  ])("is the same for equal %s", (_label, first, second) => {
    expect(recordKeyId(first)).toBe(recordKeyId(second));
  });

  it("reads only a view's own part of its buffer", () => {
    const view = new Uint8Array(bytes(9, 1, 2, 9), 1, 2);

    expect(recordKeyId(view)).toBe(recordKeyId(bytes(1, 2)));
  });
});

describe("isSameRecordKey", () => {
  it.each<[string, unknown, IDBValidKey]>([
    ["the number 5 and the string 5", 5, "5"],
    ["arrays whose items differ in type", ["a", 1], ["a", "1"]],
    ["a missing value and the string undefined", undefined, "undefined"],
  ])("is false for %s", (_label, value, key) => {
    expect(isSameRecordKey(value, key)).toBe(false);
  });

  it.each<[string, IDBValidKey, IDBValidKey]>([
    ["numbers", 5, 5],
    ["strings", "s1", "s1"],
    ["dates", new Date(5), new Date(5)],
    ["arrays", ["a", 1], ["a", 1]],
  ])("is true for equal %s", (_label, value, key) => {
    expect(isSameRecordKey(value, key)).toBe(true);
  });
});
