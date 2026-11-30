import { describe, expect, it } from "vitest";
import * as healthRoute from "./route";

const HTTP_METHODS = [
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
];

describe("GET /api/health", () => {
  it("responds 200 with status ok", async () => {
    const response = healthRoute.GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("responds with a JSON content type", () => {
    const response = healthRoute.GET();

    expect(response.headers.get("content-type")).toMatch(/application\/json/);
  });

  it("exports no handler other than GET, so Next.js answers 405 to other methods", () => {
    const exportedMethods = Object.keys(healthRoute).filter((name) =>
      HTTP_METHODS.includes(name),
    );

    expect(exportedMethods).toEqual(["GET"]);
  });
});
