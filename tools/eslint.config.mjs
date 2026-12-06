import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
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
    files: ["inline-script-hashes/index.js"],
    languageOptions: {
      sourceType: "commonjs",
    },
  },
];
