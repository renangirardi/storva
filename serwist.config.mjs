import { serwist } from "@serwist/next/config";

// Configurator mode: `serwist build` runs after `next build` and is independent
// of the bundler, so the Turbopack production build works unchanged. It also
// precaches every prerendered route's HTML, which the offline shell relies on.
export default serwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  globIgnores: ["public/sw.js.map"],
});
