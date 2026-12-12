# Format the code with one pinned Prettier and one ignore file

## Context

Nothing in the repository applied or checked the layout of its code and documents.
Each area kept its own style: two-space indentation and double quotes in `projects/marketing`, four spaces and single quotes in `infra/`, mostly single quotes in `tools/`.
Layout was decided by hand in every change, review spent time on it, and a diff could mix layout with meaning.

The development standards the project is assessed against ask for a format check in TypeScript projects, a local gate that applies the deterministic formatters and names each file it changed, and a CI that checks the format strictly.
The gate itself, its tiers and how CI is held to it, are recorded in [Run the verification gate in tiers from one stage declaration, and hold CI to it](/specs/decisions/verification-gate-tiers-and-ci-parity.md).

## Decision

- **Prettier is the one formatter**, for every TypeScript, JavaScript, JSON, CSS and Markdown file the repository's own people and agents write.
  It is held at one exact version, with no range, as a development dependency of `projects/marketing`, locked at that version in that workspace's lock file and installed by `make deps-workspace`.
  The version moves only together with a `make format` run in the same change, and no other workspace declares it.
- **One run over the whole tree.**
  `scripts/format-tree.sh` runs Prettier once from the repository root, over `.`, in a one-shot container of the pinned Node image, so `infra/`, `tools/`, `scripts/`, `docs/`, `specs/`, the root documents and the app are covered by the same invocation.
  `make format` applies it and `make format-check` checks it; the gate's `Format` stage runs the first and CI's `Format` job the second.
- **`.prettierrc.json` sets two options**: `printWidth` `100` and `proseWrap` `preserve`.
  Every other option stays at Prettier's default: double quotes, semicolons and trailing commas everywhere they are valid.
  Width 100 was measured against 80 and 120 over the tree: 80 added 7,772 lines and removed 3,930, creating three code clones the 0% duplication budgets refuse; 100 added 4,989 and removed 3,749, creating one; and 120 gained little over 100.
  `proseWrap` `preserve` is Prettier's default, stated so an editor's own setting cannot rewrap the documents' one-sentence-per-line prose.
- **`infra/functions` takes `trailingComma` `es5`**, through the one override in `.prettierrc.json`, because CloudFront Functions code is deployed from it and ES5 trailing commas parse in any ES5.1-compliant runtime.
- **`.prettierignore` is the only list of what is left alone**, each exclusion with its reason: the framework-written files and directories, the vendored agent skills, every lock file, the files the site publishes byte for byte, the code-shape records their tooling rewrites itself, `duplication-budgets.json` and each lint area's list of accepted findings (`eslint-suppressions.json`, matched by name wherever it sits), which ESLint writes in a layout of its own with no final newline, so a re-recording never leaves the tree unformatted, and the CDK output only `infra/.gitignore` hides.
  The file first ignores everything (`*`), re-includes directories (`!*/`) and takes back only the extensions of the five languages, so a file type Prettier also reads under an extension or name nobody listed (`.htm`, `.mjml`, `CITATION.cff`) stays alone; a list of the other languages' extensions would miss the next one Prettier claims.
  Prettier also reads the root `.gitignore`, which already says what is untracked output, so build output, `node_modules` and `specs/changes/` are not repeated.
  No script, Make target or workflow names an area to format or an exclusion.
- **Only the five languages are formatted.**
  YAML is not: the workflows have their own checker, and the CI parity test reads their layout.
  Shell scripts and the `Makefile` are not formatted either.
- **The format script runs up to three passes**, because Prettier 3.10.2 does not always reach its own layout in one: a member chain in `projects/marketing/e2e/partnerships.spec.ts` changed again on a second pass.
  A file still changing on the third pass fails the stage as a fault of the formatter, naming the file.
  A run that fails, on that file or on one it cannot parse, still names the files it rewrote before failing, because Prettier has written every file it could parse by then.
- **Layout alone never fails the local gate**; the gate applies the formatter and prints each file it changed.
  CI writes nothing and fails naming each unformatted file.
- **The first reformat of the tree is a commit of its own**, holding layout changes only, after every code change and before the documentation that describes it.

## Consequences

- Raising Prettier's version re-runs `make format` in the same change, with the layout changes committed apart from the version bump, because a different Prettier lays the same tree out differently.
- A branch in flight when the tree is reformatted conflicts on rebase wherever it touches a reformatted file. Its owner takes the branch's own side and re-runs `make format`.
- A file that a later stage of the gate rewrites after the formatter would leave the tree dirty after `make ci` and fail CI's check. It is excluded in `.prettierignore` with its reason, not exempted from the check.
- Re-recording a code-shape baseline never fails the format check, because the three baselines are excluded by name.
- A lint rule that contradicts the formatter is switched off rather than fought; none does today.
