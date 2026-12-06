import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import sonarjs from "eslint-plugin-sonarjs";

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

/**
 * Bundled `react-hooks` and `@next/next` rules the presets above already enforce.
 * None is in the plugin's recommended set at the pinned version; were a later
 * version to carry one, it would stay off here rather than report one defect twice.
 */
const ALREADY_OWNED_ELSEWHERE = [
  "@next/next/no-img-element",
  "react-hooks/exhaustive-deps",
  "react-hooks/incompatible-library",
  "react-hooks/purity",
  "react-hooks/refs",
  "react-hooks/set-state-in-effect",
];

const isOff = (severity) =>
  severity === "off" ||
  severity === 0 ||
  (Array.isArray(severity) && (severity[0] === "off" || severity[0] === 0));

/**
 * The complexity rule set: every rule `eslint-plugin-sonarjs` recommends. Exported by name
 * because `make lint-suppressions` reads its keys: they are the rules, with `max-lines`, that
 * eslint-suppressions.json may hold. ESLint reads only the default export.
 */
export const shapeRules = Object.fromEntries(
  Object.entries(sonarjs.configs.recommended.rules ?? {})
    .filter(([, severity]) => !isOff(severity))
    .filter(([rule]) => !ALREADY_OWNED_ELSEWHERE.includes(rule)),
);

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
  {
    // The complexity rule set, over every source file of the app, scripts/ included. Findings
    // already in the code are held in eslint-suppressions.json, never suppressed inline.
    files: ["**/*.{ts,tsx,mjs}"],
    // Planted on purpose: the focused and assertion-free tests the unit run must refuse, run
    // only by scripts/unit-test-refusals.test.mjs (EWM-232). Ignored by this block alone, so
    // the ordinary rules above still read them.
    ignores: ["test/runner-refusals/**"],
    plugins: { sonarjs },
    rules: shapeRules,
  },
  {
    // Written limits, the same in every lint area: 800 lines a file, counting every line, and a
    // cognitive complexity of 15 a function, tests included. No `files` key: the block holds every
    // file kind the app's lint reads (.jsx and .cts included), as the other three areas' do.
    plugins: { sonarjs },
    rules: {
      "max-lines": ["error", { max: 800 }],
      "sonarjs/cognitive-complexity": ["error", 15],
    },
  },
  {
    // Tests, browser specs and their helpers and fixtures are not held to the length limit.
    files: ["**/*.test.*", "**/*.spec.*", "e2e/**", "test/**"],
    rules: {
      "max-lines": "off",
    },
  },
]);

export default eslintConfig;
