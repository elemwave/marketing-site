import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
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
]);
