// The per-file coverage rule: every infrastructure source file needs at least
// one covered line, and Jest names each file that has none. The whole folder is
// a root so Jest's file map holds the sources no test loads. Coverage is
// collected only by the whole run (`make test-infrastructure` with no PATHS).
const SOURCES = "{*.{ts,js},!(node_modules|test|cdk.out|coverage)/**/*.{ts,js}}";

module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>"],
  testMatch: ["<rootDir>/test/**/*.test.ts"],
  modulePathIgnorePatterns: ["<rootDir>/cdk.out", "<rootDir>/coverage"],
  setupFiles: ["<rootDir>/test/environment.ts"],
  setupFilesAfterEnv: ["<rootDir>/test/require-assertions.ts"],
  transform: {
    "^.+\\.(tsx?|mjs)$": "ts-jest",
  },
  transformIgnorePatterns: ["/node_modules/"],
  moduleFileExtensions: ["ts", "tsx", "js", "mjs", "json"],
  // The first six negations are the tests, build output and declarations;
  // every negation after them is an exemption, marked exempt or owed above it.
  collectCoverageFrom: [
    "**/*.{ts,js}",
    "!**/node_modules/**",
    "!test/**",
    "!cdk.out/**",
    "!coverage/**",
    "!jest.config.js",
    "!**/*.d.ts",
    // exempt: runs only in CloudFront; index.ts reads it as text and the edge
    // function tests render it, so no Node test can execute it here.
    "!functions/viewer-request.js",
  ],
  // Resolved from the working directory, which the recipe sets to infra/.
  coverageThreshold: {
    [`./${SOURCES}`]: { lines: 0.01 },
  },
  coverageReporters: ["text"],
};
