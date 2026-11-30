import { describe, expect, it } from "vitest";
import { decideUpdateReload } from "./decideUpdateReload";

describe("decideUpdateReload", () => {
  it("activates the update when the tap-time check finds no session running", () => {
    expect(decideUpdateReload("idle")).toBe("activate");
  });

  it("activates the update when the database is blocked and no session can run", () => {
    expect(decideUpdateReload("unavailable")).toBe("activate");
  });

  it("hides the banner instead of reloading when a session is in progress", () => {
    expect(decideUpdateReload("in-progress")).toBe("hide");
  });

  it("hides the banner instead of reloading when the session check failed", () => {
    expect(decideUpdateReload("unknown")).toBe("hide");
  });
});
