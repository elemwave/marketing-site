import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pillButtonClassName } from "@/components/site/PillButton";
import { loadModule } from "@/test/load-module";

vi.mock("next/link", () => import("@/test/next-link-stand-in"));

type FailureScreenModule = typeof import("@/components/site/FailureScreen");

async function loadFailureScreen() {
  const { FailureScreen } = await loadModule<FailureScreenModule>("@/components/site/FailureScreen");
  expect(FailureScreen).toBeTypeOf("function");
  return FailureScreen!;
}

function stubReload() {
  const reload = vi.fn();
  vi.stubGlobal("location", { ...window.location, reload });
  return reload;
}

/** Whether a click on the element was left to the browser, the handlers of the page having run. */
function clickIsLeftToTheBrowser(element: Element): boolean {
  let leftToTheBrowser = false;
  window.addEventListener(
    "click",
    (event) => {
      leftToTheBrowser = !event.defaultPrevented;
      // jsdom implements no navigation; stop it trying once the page has had its say.
      event.preventDefault();
    },
    { once: true },
  );
  fireEvent.click(element);
  return leftToTheBrowser;
}

function classesOf(element: Element): string[] {
  return element.className.split(/\s+/);
}

describe("the failure screen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should state that something went wrong as its primary heading", async () => {
    const FailureScreen = await loadFailureScreen();
    render(<FailureScreen />);

    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeInTheDocument();
  });

  it("should explain in one sentence that reloading usually helps", async () => {
    const FailureScreen = await loadFailureScreen();
    render(<FailureScreen />);

    expect(
      screen.getByText("This page could not be shown. Reloading it usually helps."),
    ).toBeInTheDocument();
  });

  it("should reload the document when Reload the page is activated", async () => {
    const FailureScreen = await loadFailureScreen();
    const reload = stubReload();
    render(<FailureScreen />);

    fireEvent.click(screen.getByRole("button", { name: "Reload the page" }));

    expect(reload).toHaveBeenCalledOnce();
  });

  it("should reload once for each of two quick activations and leave the screen unchanged", async () => {
    const FailureScreen = await loadFailureScreen();
    const reload = stubReload();
    render(<FailureScreen />);

    const button = screen.getByRole("button", { name: "Reload the page" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(reload).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload the page" })).toBe(button);
  });

  it("should not reload by itself when it is drawn", async () => {
    const FailureScreen = await loadFailureScreen();
    const reload = stubReload();
    render(<FailureScreen />);

    expect(reload).not.toHaveBeenCalled();
  });

  it("should link home through the router by default", async () => {
    const FailureScreen = await loadFailureScreen();
    render(<FailureScreen />);

    const link = screen.getByRole("link", { name: "Back to the home page" });
    expect(link).toHaveAttribute("href", "/");
    expect(link).toHaveAttribute("data-framework-link");
  });

  it("should link home as a plain document link when asked", async () => {
    const FailureScreen = await loadFailureScreen();
    render(<FailureScreen homeNavigation="document" />);

    const link = screen.getByRole("link", { name: "Back to the home page" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/");
    expect(link).not.toHaveAttribute("data-framework-link");
    expect(clickIsLeftToTheBrowser(link)).toBe(true);
  });

  it("should draw the not-found page's dark band with a white pill button", async () => {
    const FailureScreen = await loadFailureScreen();
    const { container } = render(<FailureScreen />);

    const band = container.firstElementChild!;
    expect(band.tagName).toBe("SECTION");
    expect(classesOf(band)).toContain("bg-navy-950");
    const pill = pillButtonClassName.split(/\s+/);
    expect(classesOf(screen.getByRole("button", { name: "Reload the page" }))).toEqual(
      expect.arrayContaining(pill),
    );
    expect(classesOf(screen.getByRole("link", { name: "Back to the home page" }))).toEqual(
      expect.arrayContaining(pill),
    );
  });
});
