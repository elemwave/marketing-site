import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";

// The gate's own Node scripts: plain tooling rules, and no type-aware rule, since
// they carry no type information. make lint runs this from /scripts with the app's
// install mounted at /node_modules.
export default defineConfig([
  js.configs.recommended,
  {
    plugins: { "@eslint-community/eslint-comments": eslintComments },
    // A suppression gives its reason in the comment itself, and one that suppresses nothing fails.
    linterOptions: { reportUnusedDisableDirectives: "error" },
    languageOptions: {
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      // Only a suppression owes its reason; a comment that closes one or declares a global suppresses nothing.
      "@eslint-community/eslint-comments/require-description": [
        "error",
        { ignore: ["eslint-enable", "eslint-env", "exported", "global", "globals"] },
      ],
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
    files: ["**/*.test.*", "**/*.spec.*"],
    rules: {
      "max-lines": "off",
    },
  },
]);
