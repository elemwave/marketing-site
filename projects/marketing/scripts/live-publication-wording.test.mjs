import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { expect, test } from "vitest";

const SCRIPTS_DIRECTORY = import.meta.dirname;
const PAGE_ROUTES = path.join(SCRIPTS_DIRECTORY, "..", "e2e", "page-routes.spec.ts");
const LIVE_CHECK_SOURCES = ["evaluate-live-publication.mjs", "check-live-publication.mjs"];

/** Every string given to a `heading` property in the page-route table, read with the TypeScript parser. */
function pageHeadings() {
  const source = ts.createSourceFile(
    PAGE_ROUTES,
    readFileSync(PAGE_ROUTES, "utf8"),
    ts.ScriptTarget.Latest,
  );
  const headings = [];
  const visit = (node) => {
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(source) === "heading" &&
      ts.isStringLiteralLike(node.initializer)
    ) {
      headings.push(node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return headings;
}

test("the live check's own source holds none of the site's page headings", () => {
  const headings = pageHeadings();
  expect(headings.length).toBeGreaterThan(0);

  const held = LIVE_CHECK_SOURCES.flatMap((file) => {
    const text = readFileSync(path.join(SCRIPTS_DIRECTORY, file), "utf8");
    return headings
      .filter((heading) => text.includes(heading))
      .map((heading) => `${file}: ${heading}`);
  });
  expect(held).toEqual([]);
});
