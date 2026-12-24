import { formatAppVersion } from "@/lib/domain/formatAppVersion";

// Inlined at build time by next.config.ts.
export const APP_VERSION = formatAppVersion(
  process.env.NEXT_PUBLIC_APP_VERSION,
  process.env.NEXT_PUBLIC_COMMIT_SHA,
);
