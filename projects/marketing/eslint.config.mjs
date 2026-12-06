import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const FORBIDDEN_CHROME_IMPORTS = [
  {
    name: "@/components/site/Header",
    message: "A page contributes only its own content. Header is composed once, by app/layout.tsx.",
  },
  {
    name: "@/components/site/Footer",
    message: "A page contributes only its own content. Footer is composed once, by app/layout.tsx.",
  },
  {
    name: "@/components/site/OrganisationRecord",
    message:
      "A page contributes only its own content. OrganisationRecord is composed once, by app/(site)/layout.tsx.",
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // What the browser tests leave behind (EWM-186): ESLint does not read
    // .gitignore, so a lint after `make e2e` would read the report's bundles.
    "playwright-report/**",
    "test-results/**",
  ]),
  {
    // The standard is stated here, not left to the presets: a later preset change must not drop it.
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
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
    // A promise nobody awaits or handles fails, in product code and tests alike. These rules read
    // the type information tsconfig.json gives; the .mjs and .js files it does not cover keep the
    // untyped parser and every other rule.
    files: ["**/*.{ts,tsx,mts}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
    },
  },
  {
    // Product code asserts nothing non-null; tests and browser specs may.
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  },
  {
    files: ["app/**/page.tsx", "app/not-found.tsx"],
    rules: {
      "no-restricted-imports": ["error", { paths: FORBIDDEN_CHROME_IMPORTS }],
    },
  },
]);

export default eslintConfig;
