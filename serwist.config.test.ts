import { beforeAll, describe, expect, it, vi } from "vitest";

// The real `serwist()` deletes public/sw.js as soon as it is called, so the
// config is loaded with it replaced by a function that returns its options.
vi.mock("@serwist/next/config", () => ({
  generateGlobPatterns: (distDir: string) => [`${distDir}static/**/*`],
  serwist: (options: unknown) => options,
}));

interface Entry {
  url: string;
  revision: string | null;
  size: number;
}

interface Config {
  globPatterns: string[];
  manifestTransforms: ((entries: Entry[]) => {
    manifest: Entry[];
    warnings: string[];
  })[];
}

const BODY = ".next/server/app/manifest.webmanifest.body";
const PAGE: Entry = {
  url: ".next/server/app/index.html",
  revision: "page-hash",
  size: 1,
};
const MANIFEST: Entry = { url: BODY, revision: "content-hash", size: 507 };

let config: Config;

beforeAll(async () => {
  // A variable path: the config is an untyped module.
  const path = "./serwist.config.mjs";
  config = ((await import(path)) as { default: Config }).default;
});

describe("serwist.config.mjs", () => {
  it("keeps Serwist's default patterns and adds the manifest body", () => {
    expect(config.globPatterns).toEqual([".next/static/**/*", BODY]);
  });

  it("precaches the manifest under its real URL with its content hash, and leaves the rest alone", () => {
    const [transform] = config.manifestTransforms;

    expect(transform([PAGE, MANIFEST])).toEqual({
      manifest: [PAGE, { ...MANIFEST, url: "/manifest.webmanifest" }],
      warnings: [],
    });
  });

  it.each<[string, Entry[]]>([
    ["is missing", [PAGE]],
    ["moved elsewhere", [PAGE, { ...MANIFEST, url: `moved/${BODY}` }]],
    ["list is empty", []],
  ])("fails the build when the manifest %s", (_label, entries) => {
    const [transform] = config.manifestTransforms;

    expect(() => transform(entries)).toThrow(
      "Cannot precache .next/server/app/manifest.webmanifest.body: not found",
    );
  });
});
