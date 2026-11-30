import { describe, expect, it } from "vitest";
import { classifyRscRequest } from "./classifyRscRequest";

describe("classifyRscRequest", () => {
  it("classifies an RSC request without prefetch headers as a navigation", () => {
    expect(classifyRscRequest(new Headers({ RSC: "1" }))).toBe("navigation");
  });

  it("classifies an RSC request with Next-Router-Prefetch as a prefetch", () => {
    expect(
      classifyRscRequest(
        new Headers({ RSC: "1", "Next-Router-Prefetch": "1" }),
      ),
    ).toBe("prefetch");
  });

  it("classifies a segment prefetch as a prefetch", () => {
    expect(
      classifyRscRequest(
        new Headers({ RSC: "1", "Next-Router-Segment-Prefetch": "/_tree" }),
      ),
    ).toBe("prefetch");
  });

  it("ignores a request without the RSC header", () => {
    expect(classifyRscRequest(new Headers({ Accept: "text/html" }))).toBeNull();
  });

  it("ignores prefetch headers on a request that is not RSC", () => {
    expect(
      classifyRscRequest(new Headers({ "Next-Router-Prefetch": "1" })),
    ).toBeNull();
  });

  it("ignores an RSC header with a value other than 1", () => {
    expect(classifyRscRequest(new Headers({ RSC: "0" }))).toBeNull();
  });
});
