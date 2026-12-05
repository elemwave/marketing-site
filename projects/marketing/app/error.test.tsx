import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import * as errorModule from "@/app/error";
import { expectNoOrganisationRecordScript } from "@/test/expect-organisation-record";
import { plantedFailures } from "@/test/planted-failures";

// Widened so the tests can pass what the framework may hand over: any thrown value.
const ErrorPage: ComponentType<{ error: unknown }> = errorModule.default;

const thrownError = plantedFailures[0].thrown;

describe("the page-level failure screen", () => {
  it("should show the failure screen's heading in place of the page", () => {
    render(<ErrorPage error={thrownError} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Something went wrong" }),
    ).toBeInTheDocument();
  });

  it("should add no header or footer of its own", () => {
    render(<ErrorPage error={thrownError} />);

    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });

  it("should export no metadata, so the failed page keeps its own title and declares no canonical address", () => {
    expect(Object.keys(errorModule)).not.toContain("metadata");
    expect(Object.keys(errorModule)).not.toContain("generateMetadata");
  });

  it("should publish no organisation record", () => {
    render(<ErrorPage error={thrownError} />);

    expect(expectNoOrganisationRecordScript()).toBe(0);
  });

  it.each(plantedFailures)(
    "should show the failure screen and nothing of the thrown value ($label)",
    ({ thrown, leaks }) => {
      render(<ErrorPage error={thrown} />);

      expect(
        screen.getByRole("heading", { level: 1, name: "Something went wrong" }),
      ).toBeInTheDocument();
      for (const leak of leaks) {
        expect(document.body.textContent).not.toContain(leak);
      }
      expect(document.querySelector("img")).toBeNull();
    },
  );
});
