import { describe, expect, it } from "vitest";
import { formatAppVersion } from "./formatAppVersion";

describe("formatAppVersion", () => {
  it("shows the version with the short commit SHA of the build", () => {
    expect(
      formatAppVersion("0.1.0", "e2a96cc1f0d2b3a4c5d6e7f8091a2b3c4d5e6f70"),
    ).toBe("0.1.0 (e2a96cc)");
  });

  it("keeps a SHA that is already short", () => {
    expect(formatAppVersion("0.1.0", "abc")).toBe("0.1.0 (abc)");
  });

  it("shows dev as the build when no SHA was available", () => {
    expect(formatAppVersion("0.1.0", undefined)).toBe("0.1.0 (dev)");
  });

  it("shows dev as the build when the SHA is empty", () => {
    expect(formatAppVersion("0.1.0", "")).toBe("0.1.0 (dev)");
  });

  it("shows unknown when the version is missing", () => {
    expect(formatAppVersion(undefined, undefined)).toBe("unknown (dev)");
  });

  it("shows unknown when the version is empty", () => {
    expect(formatAppVersion("", "e2a96cc")).toBe("unknown (e2a96cc)");
  });
});
