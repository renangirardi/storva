module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "lib-stays-pure",
      comment: "Architecture Guild, Separation of concerns",
      severity: "error",
      from: { path: "^lib/" },
      to: { path: "^(components|app|hooks)/" },
    },
    {
      name: "hooks-below-ui",
      comment: "Architecture Guild, Folder structure",
      severity: "error",
      from: { path: "^hooks/" },
      to: { path: "^(components|app)/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true, // also checks type-only imports
    tsConfig: { fileName: "tsconfig.json" },
  },
};
