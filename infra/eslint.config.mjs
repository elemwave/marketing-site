import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";
import tseslint from "typescript-eslint";

// make lint runs this from /infra with the app's install mounted at /node_modules,
// so the packages imported here resolve from the app's lock file.
export default defineConfig([
  // What a synthesis and a coverage run leave behind.
  globalIgnores(["cdk.out/**", "coverage/**"]),
  {
    // A suppression gives its reason in the comment itself, and one that suppresses nothing fails.
    plugins: { "@eslint-community/eslint-comments": eslintComments },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // Only a suppression owes its reason; a comment that closes one or declares a global suppresses nothing.
      "@eslint-community/eslint-comments/require-description": [
        "error",
        { ignore: ["eslint-enable", "eslint-env", "exported", "global", "globals"] },
      ],
    },
  },
  {
    // The rules the app holds, and the promise rules, which read tsconfig.json's type information.
    files: ["**/*.ts"],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
    },
  },
  {
    // Product code asserts nothing non-null; tests may.
    files: ["test/**/*.ts"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    ignores: ["functions/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: {
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    files: ["jest.config.js"],
    languageOptions: {
      sourceType: "commonjs",
    },
  },
  {
    // Written limits, the same in every lint area: 800 lines a file, counting every line, and a
    // cognitive complexity of 15 a function, tests included. Findings already in the code are
    // held in eslint-suppressions.json.
    plugins: { sonarjs },
    rules: {
      "max-lines": ["error", { max: 800 }],
      "sonarjs/cognitive-complexity": ["error", 15],
    },
  },
  {
    // Tests are not held to the length limit.
    files: ["test/**", "**/*.test.*"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    // The CloudFront Function runs on its JS 2.0 runtime as a script, with no Node globals. Its
    // placeholder is replaced at synth time, and the runtime calls handler, which nothing here does.
    files: ["functions/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: "script",
      globals: {
        __EXPECTED_AUTHORISATION__: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["error", { varsIgnorePattern: "^handler$" }],
    },
  },
]);
