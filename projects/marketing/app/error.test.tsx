import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import { expectNoOrganisationRecordScript } from "@/test/expect-organisation-record";
import { loadModule } from "@/test/load-module";
import { plantedFailures } from "@/test/planted-failures";

type ErrorModule = typeof import("@/app/error");

async function loadErrorModule() {
  const errorModule = await loadModule<ErrorModule>("@/app/error");
  expect(errorModule.default).toBeTypeOf("function");
  // Widened so the tests can pass what the framework may hand over: any thrown value.
  const ErrorPage: ComponentType<{ error: unknown }> = errorModule.default!;
  return { errorModule, ErrorPage };
}

const thrownError = plantedFailures[0].thrown;

describe("the page-level failure screen", () => {
  it("should show the failure screen's heading in place of the page", async () => {
    const { ErrorPage } = await loadErrorModule();
    render(<ErrorPage error={thrownError} />);

    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeInTheDocument();
  });

  it("should add no header or footer of its own", async () => {
    const { ErrorPage } = await loadErrorModule();
    render(<ErrorPage error={thrownError} />);

    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });

  it("should export no metadata, so the failed page keeps its own title and declares no canonical address", async () => {
    const { errorModule } = await loadErrorModule();

    expect(Object.keys(errorModule)).not.toContain("metadata");
    expect(Object.keys(errorModule)).not.toContain("generateMetadata");
  });

  it("should publish no organisation record", async () => {
    const { ErrorPage } = await loadErrorModule();
    render(<ErrorPage error={thrownError} />);

    expect(expectNoOrganisationRecordScript()).toBe(0);
  });

  it.each(plantedFailures)(
    "should show the failure screen and nothing of the thrown value ($label)",
    async ({ thrown, leaks }) => {
      const { ErrorPage } = await loadErrorModule();
      render(<ErrorPage error={thrown} />);

      expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeInTheDocument();
      for (const leak of leaks) {
        expect(document.body.textContent).not.toContain(leak);
      }
      expect(document.querySelector("img")).toBeNull();
    },
  );
});
