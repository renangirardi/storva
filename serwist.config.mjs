import { generateGlobPatterns, serwist } from "@serwist/next/config";

// Next.js writes `app/manifest.ts` here at build time. Serwist's default
// patterns only take `.html` from the server output, so without this the web
// app manifest is never precached and fails to load offline.
const WEB_APP_MANIFEST_BODY = ".next/server/app/manifest.webmanifest.body";

function renameWebAppManifest(entries) {
  const entry = entries.find(({ url }) => url === WEB_APP_MANIFEST_BODY);
  // A Next.js upgrade could move the file. Failing the build is better than
  // shipping an offline shell that silently lacks its manifest again.
  if (!entry) {
    throw new Error(`Cannot precache ${WEB_APP_MANIFEST_BODY}: not found`);
  }
  return {
    manifest: entries.map((item) =>
      item === entry
        ? // The revision stays the file's content hash, so a deploy that
          // changes the manifest replaces the cached one.
          { ...item, url: "/manifest.webmanifest" }
        : item,
    ),
    warnings: [],
  };
}

// Configurator mode: `serwist build` runs after `next build` and is independent
// of the bundler, so the Turbopack production build works unchanged. It also
// precaches every prerendered route's HTML, which the offline shell relies on.
export default serwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  globPatterns: [...generateGlobPatterns(".next/"), WEB_APP_MANIFEST_BODY],
  globIgnores: ["public/sw.js.map"],
  manifestTransforms: [renameWebAppManifest],
});
