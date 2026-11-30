import { describe, expect, it } from "vitest";
import {
  buildOfflineShellManifest,
  isOfflineShellCacheName,
  normalizeRoutePath,
  NOT_FOUND_CACHE_KEY,
  rscCacheKey,
} from "./buildOfflineShellManifest";

const BUILD_ENTRIES = [
  { url: "/", revision: "a1" },
  { url: "/settings", revision: "b2" },
  { url: "/_next/static/chunks/main-abc.js", revision: null },
  { url: "/_next/static/css/app.css", revision: null },
  { url: "/icons/icon-192.png", revision: "c3" },
  { url: "/manifest.webmanifest", revision: "d4" },
];

describe("buildOfflineShellManifest", () => {
  it("lists only the prerendered page routes, sorted", () => {
    const { routes } = buildOfflineShellManifest(BUILD_ENTRIES);

    expect(routes).toEqual(["/", "/settings"]);
  });

  it("picks up a static route a later feature adds", () => {
    const { routes } = buildOfflineShellManifest([
      ...BUILD_ENTRIES,
      { url: "/exercises/edit", revision: "e5" },
    ]);

    expect(routes).toEqual(["/", "/exercises/edit", "/settings"]);
  });

  it("accepts plain string entries", () => {
    const { routes } = buildOfflineShellManifest([
      "/settings",
      "/_next/static/x.js",
    ]);

    expect(routes).toEqual(["/settings"]);
  });

  it("merges a route listed with and without a trailing slash", () => {
    const { routes } = buildOfflineShellManifest(["/settings/", "/settings"]);

    expect(routes).toEqual(["/settings"]);
  });

  it("ignores absolute URLs to other origins", () => {
    const { routes } = buildOfflineShellManifest([
      "https://example.com/page",
      "/",
    ]);

    expect(routes).toEqual(["/"]);
  });

  it("returns no routes for an empty manifest", () => {
    const manifest = buildOfflineShellManifest([]);

    expect(manifest.routes).toEqual([]);
    expect(isOfflineShellCacheName(manifest.cacheName)).toBe(true);
  });

  it("names the cache the same for the same build in any order", () => {
    const reversed = [...BUILD_ENTRIES].reverse();

    expect(buildOfflineShellManifest(reversed).cacheName).toBe(
      buildOfflineShellManifest(BUILD_ENTRIES).cacheName,
    );
  });

  it("names the cache differently when any revision changes", () => {
    const changed = BUILD_ENTRIES.map((entry) =>
      entry.url === "/settings" ? { ...entry, revision: "b3" } : entry,
    );

    expect(buildOfflineShellManifest(changed).cacheName).not.toBe(
      buildOfflineShellManifest(BUILD_ENTRIES).cacheName,
    );
  });
});

describe("isOfflineShellCacheName", () => {
  it("recognises a cache this service worker created", () => {
    expect(
      isOfflineShellCacheName(
        buildOfflineShellManifest(BUILD_ENTRIES).cacheName,
      ),
    ).toBe(true);
  });

  it("does not claim Serwist's precache", () => {
    expect(isOfflineShellCacheName("serwist-precache-v2-https://x/")).toBe(
      false,
    );
  });
});

describe("rscCacheKey", () => {
  it("maps the root route to an index key", () => {
    expect(rscCacheKey("/")).toBe("/__offline-shell/rsc/index");
  });

  it("maps a nested route under the rsc prefix", () => {
    expect(rscCacheKey("/settings")).toBe("/__offline-shell/rsc/settings");
  });

  it("never collides with the not-found key", () => {
    expect(rscCacheKey("/not-found")).not.toBe(NOT_FOUND_CACHE_KEY);
  });
});

describe("normalizeRoutePath", () => {
  it("strips a trailing slash", () => {
    expect(normalizeRoutePath("/settings/")).toBe("/settings");
  });

  it("keeps the root path", () => {
    expect(normalizeRoutePath("/")).toBe("/");
  });

  it("leaves a path without a trailing slash unchanged", () => {
    expect(normalizeRoutePath("/settings")).toBe("/settings");
  });
});
