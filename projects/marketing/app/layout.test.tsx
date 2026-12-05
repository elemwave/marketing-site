import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectSingleMainLandmark } from "@/test/page-landmarks";
import RootLayout from "./layout";

const { localFont, googleFont } = vi.hoisted(() => ({
  localFont: vi.fn((options: { variable: string }) => ({ variable: options.variable })),
  googleFont: vi.fn(() => ({ variable: "--font-google" })),
}));

vi.mock("react-calendly", () => ({ PopupModal: () => <div data-testid="calendly" /> }));
vi.mock("next/font/local", () => ({ default: localFont }));
// Mocked only so that a layout loading from Google Fonts again fails the font
// case on an assertion rather than stopping the whole file from loading.
vi.mock("next/font/google", () => ({ Montserrat: googleFont, Inter: googleFont }));

beforeEach(() => {
  process.env.CALENDLY_URL = "https://calendly.test/x";
});

afterEach(() => {
  delete process.env.CALENDLY_URL;
});

function renderLayout() {
  render(<RootLayout>content</RootLayout>);
}

describe("the root layout", () => {
  it("loads Montserrat and Inter from the site's own font files", async () => {
    // The loaders run when the layout module is evaluated, and Vitest clears a
    // spy's calls before each test, so the module is evaluated again here.
    vi.resetModules();
    await import("./layout");

    expect(localFont).toHaveBeenCalledTimes(2);
    expect(localFont).toHaveBeenCalledWith({
      src: "./fonts/montserrat-latin-wght-normal.woff2",
      weight: "400 700",
      variable: "--font-montserrat",
    });
    expect(localFont).toHaveBeenCalledWith({
      src: "./fonts/inter-latin-wght-normal.woff2",
      weight: "300 600",
      variable: "--font-inter",
    });
    expect(googleFont).not.toHaveBeenCalled();
  });

  it("presents the header, then the page content, then the footer, in order", () => {
    renderLayout();

    const banner = screen.getByRole("banner");
    const main = screen.getByRole("main");
    const contentinfo = screen.getByRole("contentinfo");
    expect(
      banner.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      main.compareDocumentPosition(contentinfo) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("exposes exactly one primary-content landmark holding the page content", () => {
    renderLayout();

    const main = expectSingleMainLandmark();
    expect(main).toHaveTextContent("content");
  });

  it("adds no styling wrapper around the header", () => {
    renderLayout();

    const bannerParentClasses = screen
      .getByRole("banner")
      .parentElement?.className.split(/\s+/)
      .filter(Boolean);

    expect(bannerParentClasses).not.toContain("bg-navy-950");
    expect(bannerParentClasses).not.toContain("overflow-hidden");
    expect(bannerParentClasses).not.toContain("relative");
  });
});
