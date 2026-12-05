import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import thresholds from "../../config/coverage-thresholds.json" with { type: "json" };

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^.+\.(png|jpe?g|gif|webp|avif|svg)$/,
        replacement: path.resolve(rootDir, "test/image-stub.ts"),
      },
      { find: "@", replacement: rootDir },
    ],
  },
  server: { fs: { allow: [path.resolve(rootDir, "..", "..")] } },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
    // The default allows a focused test whenever CI is unset, and `make test-app` passes no CI.
    allowOnly: false,
    // A test that makes no assertion fails, so it is never counted as covering what it touches.
    expect: { requireAssertions: true },
    include: [
      "{app,components,lib,scripts}/**/*.test.{ts,tsx,mjs}",
      "../../tools/**/*.test.{js,mjs}",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      reportsDirectory: "../../coverage",
      // tools/ and the root scripts/ sit outside this project's root.
      allowExternal: true,
      include: [
        "app/**/*.{ts,tsx}",
        "components/**/*.{ts,tsx}",
        "lib/**/*.{ts,tsx}",
        "scripts/**/*.{js,mjs}",
        "../../tools/**/*.{js,mjs}",
        "../../scripts/**/*.{js,mjs}",
      ],
      // The first three patterns are the tests themselves and declarations;
      // every entry after them is an exemption, marked exempt or owed above it.
      exclude: [
        "**/*.test.{ts,tsx,js,mjs}",
        "**/*.d.ts",
        "../../tools/**/tests/**",
        // exempt: tools/audit-gate/tests/run.test.js runs it only as a spawned child
        // process, which this measurement cannot see; only a measurement that
        // follows child processes would lift it.
        "../../tools/audit-gate/run.js",
        // exempt: tools/ci-gate/tests/duplication-report.test.js runs it only as a
        // spawned child process, which this measurement cannot see; only a
        // measurement that follows child processes would lift it.
        "../../scripts/lib/duplication-report.mjs",
        // owed: untested on 2026-12-05; lifted by a test that covers it.
        "../../scripts/red-run/vitest-junit.mjs",
        // owed: untested on 2026-12-05; lifted by a test that covers it.
        "scripts/check-shape-lint.mjs",
        // owed: untested on 2026-12-05; lifted by a test that covers it.
        "scripts/check-shape-plugin-pin.mjs",
        // owed: untested on 2026-12-05; lifted by a test that covers it.
        "scripts/write-serve-headers.mjs",
      ],
      thresholds: {
        // Every measured file needs at least one covered line: the tool names
        // each file that has none.
        perFile: { lines: 0.01 },
        // The aggregate figures measure the product code alone: top-level keys
        // would also count every file in the scripts and tools.
        "{app,components,lib}/**": {
          lines: thresholds.linesPercent,
          statements: thresholds.statementsPercent,
          functions: thresholds.functionsPercent,
          branches: thresholds.branchesPercent,
        },
      },
    },
  },
});
