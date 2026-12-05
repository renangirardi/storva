const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

module.exports = {
  ci: {
    collect: {
      numberOfRuns: 1,
      settings: {
        onlyCategories: ["accessibility"],
        ...(bypassSecret && {
          extraHeaders: JSON.stringify({
            "x-vercel-protection-bypass": bypassSecret,
          }),
        }),
      },
    },
    assert: {
      assertions: {
        "categories:accessibility": ["error", { minScore: 0.9 }],
      },
    },
    // Reports stay in the workflow artifact rather than public storage, in a
    // folder that is not hidden: upload-artifact skips hidden files by
    // default (Ops/Infra Guild, pipeline-cases.md).
    upload: {
      target: "filesystem",
      outputDir: "lighthouse-report",
    },
  },
};
