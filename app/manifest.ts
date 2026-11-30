import type { MetadataRoute } from "next";
import { colors } from "@/styles/tokens";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "storva",
    short_name: "storva",
    description: "A personal, offline gym workout tracker.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: colors.background,
    theme_color: colors.background,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
