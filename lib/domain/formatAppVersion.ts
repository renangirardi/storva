const SHORT_SHA_LENGTH = 7;

/**
 * Formats `<version> (<build>)`, where the build is the short commit SHA of
 * the deployed build, or `dev` when no SHA was available at build time.
 */
export function formatAppVersion(
  version: string | undefined,
  commitSha: string | undefined,
): string {
  const build = commitSha ? commitSha.slice(0, SHORT_SHA_LENGTH) : "dev";
  return `${version || "unknown"} (${build})`;
}
