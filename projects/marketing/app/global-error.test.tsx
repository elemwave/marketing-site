import { queryAllByRole, queryByRole } from "@testing-library/react";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import GlobalErrorPage from "@/app/global-error";
import { plantedFailures } from "@/test/planted-failures";

vi.mock("./globals.css", () => ({}));
vi.mock("next/link", () => import("@/test/next-link-stand-in"));

/**
 * Draws the last-resort document as markup and parses it: a document root
 * cannot be mounted inside a test container. Its body is copied into the test's
 * own document, whose window the accessible-name queries need.
 */
function drawDocument(thrown: unknown = plantedFailures[0].thrown) {
  // Widened so the tests can pass what the framework may hand over: any thrown value.
  const GlobalError: ComponentType<{ error: unknown }> = GlobalErrorPage;
  const markup = renderToStaticMarkup(<GlobalError error={thrown} />);
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  const body = document.createElement("div");
  body.append(...Array.from(parsed.body.childNodes, (node) => document.importNode(node, true)));
  document.body.append(body);
  return { markup, parsed, body };
}

describe("the last-resort failure screen", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("should draw a complete English document of its own", () => {
    const { markup, parsed } = drawDocument();

    expect(markup).toMatch(/^<html lang="en"[ >]/);
    expect(markup).toContain("<body");
    expect(parsed.documentElement.lang).toBe("en");
  });

  it("should name the browser tab Something went wrong | Elemwave", () => {
    const { parsed } = drawDocument();

    expect(parsed.title).toBe("Something went wrong | Elemwave");
  });

  it("should use the visitor's own sans-serif typeface in place of the site's", () => {
    const { parsed } = drawDocument();

    expect(parsed.documentElement.classList).toContain("font-sans");
  });

  it("should hold no site header or footer", () => {
    const { body } = drawDocument();

    expect(queryByRole(body, "banner")).toBeNull();
    expect(queryByRole(body, "contentinfo")).toBeNull();
  });

  it("should hold the failure screen in the one main landmark", () => {
    const { body } = drawDocument();

    const landmarks = queryAllByRole(body, "main");
    expect(landmarks).toHaveLength(1);
    expect(landmarks[0].id).toBe("main-content");
    expect(
      queryByRole(landmarks[0], "heading", { level: 1, name: "Something went wrong" }),
    ).not.toBeNull();
  });

  it("should link home as a plain document link", () => {
    const { body } = drawDocument();

    const link = queryByRole(body, "link", { name: "Back to the home page" });
    expect(link?.tagName).toBe("A");
    expect(link?.getAttribute("href")).toBe("/");
    expect(link?.hasAttribute("data-framework-link")).toBe(false);
  });

  it("should publish no organisation record and declare no canonical address", () => {
    const { parsed } = drawDocument();

    expect(parsed.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(0);
    expect(parsed.querySelectorAll('link[rel="canonical"]')).toHaveLength(0);
  });

  it.each(plantedFailures)(
    "should show the failure screen and nothing of the thrown value ($label)",
    ({ thrown, leaks }) => {
      const { parsed, body } = drawDocument(thrown);

      expect(
        queryByRole(body, "heading", { level: 1, name: "Something went wrong" }),
      ).not.toBeNull();
      for (const leak of leaks) {
        expect(parsed.documentElement.textContent).not.toContain(leak);
      }
      expect(parsed.querySelector("img")).toBeNull();
    },
  );
});
