import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";

export default [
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
    // held in tools/eslint-suppressions.json.
    plugins: { sonarjs },
    rules: {
      "max-lines": ["error", { max: 800 }],
      "sonarjs/cognitive-complexity": ["error", 15],
    },
  },
  {
    // Tests are not held to the length limit.
    files: ["**/tests/**", "**/*.test.*", "**/*.spec.*"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    files: ["inline-script-hashes/index.js"],
    languageOptions: {
      sourceType: "commonjs",
    },
  },
];
