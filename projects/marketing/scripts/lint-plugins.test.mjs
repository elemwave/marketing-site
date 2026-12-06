import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * A guard that the plugins bundled by `eslint-config-next` still report under
 * the installed ESLint major (EWM-30).
 *
 * `eslint-plugin-react`, `eslint-plugin-import` and `eslint-plugin-jsx-a11y`
 * declare no ESLint 10 peer, so npm installs them with the peer overridden. A
 * plugin that crashes on a removed rule-context member, or loads and goes
 * silent, would leave `npm run lint` green while checking nothing; each case
 * here fails if its rule stops reporting.
 */
const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/**
 * The first lint builds the whole ESLint configuration cold: about 3 s on an
 * idle machine, but over 30 s on a host as loaded as the full gate can leave
 * it (EWM-128, EWM-177). A warm-up lint pays that once, under this allowance,
 * so each case below lints with the configuration already loaded. Finite, so a
 * load that hangs still fails.
 */
const COLD_LOAD_TIMEOUT_MS = 90_000;

/**
 * The made-up path `components/probe.tsx` is not on disk, so the project
 * service that gives the app's TypeScript its type information cannot know it.
 * These cases need no type information: they run with the type-aware rules off.
 */
const eslint = new ESLint({
  cwd: projectRoot,
  overrideConfig: tseslint.configs.disableTypeChecked,
});

async function ruleIdsFor(filePath, source) {
  const [result] = await eslint.lintText(source, {
    filePath: path.join(projectRoot, filePath),
  });
  return result.messages.map((message) => message.ruleId);
}

describe("eslint-config-next plugins under the installed ESLint", () => {
  beforeAll(async () => {
    await ruleIdsFor("components/probe.tsx", "export const Probe = () => <p />;\n");
  }, COLD_LOAD_TIMEOUT_MS);

  it("reports react/jsx-key for a list item without a key", async () => {
    const ids = await ruleIdsFor(
      "components/probe.tsx",
      "export const Probe = () => <ul>{[1, 2].map((n) => <li>{n}</li>)}</ul>;\n",
    );
    expect(ids).toContain("react/jsx-key");
  });

  it("reports jsx-a11y/alt-text for an image without alt text", async () => {
    const ids = await ruleIdsFor(
      "components/probe.tsx",
      'export const Probe = () => <img src="/x.png" />;\n',
    );
    expect(ids).toContain("jsx-a11y/alt-text");
  });

  it("reports import/no-anonymous-default-export for an anonymous default", async () => {
    const ids = await ruleIdsFor(
      "components/probe.tsx",
      "export default () => null;\n",
    );
    expect(ids).toContain("import/no-anonymous-default-export");
  });
});
