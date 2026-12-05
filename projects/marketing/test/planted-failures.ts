/** A value a test makes a boundary catch, and the texts of it that must never reach the page. */
export interface PlantedFailure {
  label: string;
  thrown: unknown;
  leaks: string[];
}

function errorWithAStack(): Error {
  const error = new Error("secret internal detail");
  error.stack =
    "Error: secret internal detail\n    at BrokenPricingTable (app/(site)/page.tsx:12:7)";
  return error;
}

/**
 * What a component may throw while it draws, read by both boundaries' tests. A
 * value thrown in the browser is passed on as it is, so it need not be an error.
 */
export const plantedFailures: PlantedFailure[] = [
  {
    label: "an error carrying a message and a stack",
    thrown: errorWithAStack(),
    leaks: ["secret internal detail", "BrokenPricingTable"],
  },
  {
    label: "a string carrying markup",
    thrown: "<img src=x onerror=alert(1)>",
    leaks: ["<img", "onerror", "alert(1)"],
  },
  { label: "undefined", thrown: undefined, leaks: ["undefined"] },
  {
    label: "a plain object",
    thrown: { message: "secret internal detail" },
    leaks: ["secret internal detail", "[object Object]"],
  },
];
